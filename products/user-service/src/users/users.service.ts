import { Injectable, NotFoundException } from '@nestjs/common';
import { UsersRepository } from './users.repository';
import { UpdateUserDto } from './dto/update-user.dto';
import { ResponseUtil } from '../utils/response.util';

@Injectable()
export class UsersService {
  constructor(private usersRepository: UsersRepository) {}

  async getMe(userId: number) {
    const user = await this.usersRepository.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    return ResponseUtil.success('Profile fetched successfully', { user });
  }

  async updateMe(userId: number, dto: UpdateUserDto) {
    const user = await this.usersRepository.update(userId, {
      firstName: dto.firstName,
      lastName: dto.lastName,
    });
    return ResponseUtil.success('Profile updated successfully', { user });
  }
}
