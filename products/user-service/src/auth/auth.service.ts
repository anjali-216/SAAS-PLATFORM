import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { UsersRepository } from '../users/users.repository';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { ResponseUtil } from '../utils/response.util';

@Injectable()
export class AuthService {
  constructor(
    private usersRepository: UsersRepository,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.usersRepository.findByEmail(dto.email);
    if (existing) throw new ConflictException('Email already registered');

    const hashed = await bcrypt.hash(dto.password, 10);
    const user = await this.usersRepository.create({
      email: dto.email,
      password: hashed,
      firstName: dto.firstName,
      lastName: dto.lastName,
    });

    const tokens = await this.createTokens(user.id, user.email, user.role);
    return ResponseUtil.success('Registration successful', { user, ...tokens });
  }

  async login(dto: LoginDto) {
    const user = await this.usersRepository.findByEmail(dto.email);
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.password);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    if (!user.is_active) throw new UnauthorizedException('Account is disabled');

    const { password: _, ...safeUser } = user;
    const tokens = await this.createTokens(user.id, user.email, user.role);
    return ResponseUtil.success('Login successful', { user: safeUser, ...tokens });
  }

  async refresh(refreshToken: string) {
    if (!refreshToken) throw new BadRequestException('Refresh token required');

    let payload: any;
    try {
      payload = this.jwtService.verify(refreshToken, {
        secret: this.configService.get('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const stored = await this.usersRepository.findRefreshToken(refreshToken);
    if (!stored) throw new UnauthorizedException('Refresh token expired or revoked');

    await this.usersRepository.revokeRefreshToken(refreshToken);
    const tokens = await this.createTokens(payload.sub, payload.email, payload.role);
    return ResponseUtil.success('Token refreshed', tokens);
  }

  async logout(refreshToken: string, userId: number) {
    if (refreshToken) {
      await this.usersRepository.revokeRefreshToken(refreshToken);
    }
    return ResponseUtil.success('Logged out successfully');
  }

  private async createTokens(userId: number, email: string, role: string) {
    const payload = { sub: userId, email, role };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.configService.get('jwt.secret'),
      expiresIn: this.configService.get('jwt.expiresIn'),
    });

    const refreshExpiresIn = this.configService.get<string>('jwt.refreshExpiresIn');
    const refreshToken = this.jwtService.sign(payload, {
      secret: this.configService.get('jwt.refreshSecret'),
      expiresIn: refreshExpiresIn,
    });

    const daysMatch = refreshExpiresIn.match(/(\d+)d/);
    const days = daysMatch ? parseInt(daysMatch[1]) : 7;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + days);

    await this.usersRepository.storeRefreshToken(userId, refreshToken, expiresAt);
    return { accessToken, refreshToken };
  }
}
