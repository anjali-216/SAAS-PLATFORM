import { Injectable, NotFoundException } from '@nestjs/common';
import { SafeUser, UpdateUserData, UsersRepository } from './users.repository';

export interface UpdateProfileDto {
  firstName?: string;
  lastName?: string;
}

@Injectable()
export class UsersService {
  constructor(private readonly usersRepository: UsersRepository) {}

  async getProfile(userId: number): Promise<SafeUser> {
    const user = await this.usersRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async updateProfile(userId: number, dto: UpdateProfileDto): Promise<SafeUser> {
    const existing = await this.usersRepository.findById(userId);
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const updateData: UpdateUserData = {};
    if (dto.firstName !== undefined) updateData.first_name = dto.firstName;
    if (dto.lastName !== undefined) updateData.last_name = dto.lastName;

    const updated = await this.usersRepository.update(userId, updateData);
    if (!updated) {
      throw new NotFoundException('User not found after update');
    }
    return updated;
  }

  async findAll(): Promise<SafeUser[]> {
    return this.usersRepository.findAll();
  }
}
