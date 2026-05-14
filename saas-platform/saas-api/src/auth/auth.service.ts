import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { RowDataPacket } from 'mysql2/promise';
import { AppConfig } from '../config/configuration';
import { DatabaseService } from '../database/database.service';
import { SafeUser, UsersRepository } from '../users/users.repository';
import { JwtPayload } from './strategies/jwt.strategy';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: SafeUser;
  accessToken: string;
  refreshToken: string;
}

interface RefreshTokenRow extends RowDataPacket {
  id: number;
  user_id: number;
  revoked: number;
  expires_at: Date;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<AppConfig, true>,
    private readonly db: DatabaseService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const existing = await this.usersRepository.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email address is already registered');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 12);

    const user = await this.usersRepository.create({
      email: dto.email,
      password: hashedPassword,
      firstName: dto.firstName,
      lastName: dto.lastName,
    });

    const tokens = await this.generateTokens(user.id, user.email, user.role);

    return { user, ...tokens };
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const userWithPassword = await this.usersRepository.findByEmail(dto.email);

    if (!userWithPassword) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!userWithPassword.is_active) {
      throw new UnauthorizedException('Account is deactivated');
    }

    const passwordValid = await bcrypt.compare(dto.password, userWithPassword.password);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Return safe user (without password)
    const { password: _password, ...safeUser } = userWithPassword;
    void _password;

    const tokens = await this.generateTokens(safeUser.id, safeUser.email, safeUser.role);

    return { user: safeUser, ...tokens };
  }

  async refresh(refreshToken: string): Promise<{ accessToken: string }> {
    const jwtConfig = this.configService.get('jwt', { infer: true });

    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(refreshToken, {
        secret: jwtConfig.refreshSecret,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const tokenHash = await this.hashToken(refreshToken);

    const [rows] = await this.db.query<RefreshTokenRow[]>(
      'SELECT id, user_id, revoked, expires_at FROM refresh_tokens WHERE token_hash = ? AND user_id = ? LIMIT 1',
      [tokenHash, payload.sub],
    );

    if (rows.length === 0 || rows[0].revoked === 1) {
      throw new UnauthorizedException('Refresh token has been revoked or does not exist');
    }

    const tokenRecord = rows[0];
    if (new Date(tokenRecord.expires_at) < new Date()) {
      throw new UnauthorizedException('Refresh token has expired');
    }

    const user = await this.usersRepository.findById(payload.sub);
    if (!user || !user.is_active) {
      throw new UnauthorizedException('User not found or deactivated');
    }

    const jwtPayload: JwtPayload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = this.jwtService.sign(jwtPayload, {
      secret: jwtConfig.secret,
      expiresIn: jwtConfig.expiresIn,
    });

    return { accessToken };
  }

  async logout(userId: number, refreshToken: string): Promise<void> {
    const tokenHash = await this.hashToken(refreshToken);

    await this.db.execute(
      'UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = ? AND user_id = ?',
      [tokenHash, userId],
    );
  }

  async generateTokens(userId: number, email: string, role: string): Promise<AuthTokens> {
    const jwtConfig = this.configService.get('jwt', { infer: true });

    const payload: JwtPayload = { sub: userId, email, role };

    const accessToken = this.jwtService.sign(payload, {
      secret: jwtConfig.secret,
      expiresIn: jwtConfig.expiresIn,
    });

    const refreshToken = this.jwtService.sign(payload, {
      secret: jwtConfig.refreshSecret,
      expiresIn: jwtConfig.refreshExpiresIn,
    });

    const tokenHash = await this.hashToken(refreshToken);

    // Calculate expiry based on refreshExpiresIn
    const expiresAt = this.calculateExpiry(jwtConfig.refreshExpiresIn);

    await this.db.executeInsert(
      'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
      [userId, tokenHash, expiresAt],
    );

    return { accessToken, refreshToken };
  }

  private async hashToken(token: string): Promise<string> {
    return bcrypt.hash(token, 10);
  }

  private calculateExpiry(expiresIn: string): Date {
    const now = new Date();
    const match = /^(\d+)([smhd])$/.exec(expiresIn);

    if (!match) {
      // Default to 7 days if format is unrecognized
      now.setDate(now.getDate() + 7);
      return now;
    }

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case 's':
        now.setSeconds(now.getSeconds() + value);
        break;
      case 'm':
        now.setMinutes(now.getMinutes() + value);
        break;
      case 'h':
        now.setHours(now.getHours() + value);
        break;
      case 'd':
        now.setDate(now.getDate() + value);
        break;
    }

    return now;
  }
}
