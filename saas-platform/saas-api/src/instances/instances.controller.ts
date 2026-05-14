import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { SafeUser } from '../users/users.repository';
import { ApproveInstanceDto } from './dto/approve-instance.dto';
import { RejectInstanceDto } from './dto/reject-instance.dto';
import { RequestInstanceDto } from './dto/request-instance.dto';
import { UpdateDeploymentDto } from './dto/update-deployment.dto';
import { UpdateInstanceServiceDto } from './dto/update-instance-service.dto';
import { InstancesService } from './instances.service';

@ApiTags('instances')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('instances')
export class InstancesController {
  constructor(private readonly service: InstancesService) {}

  @Get()
  @ApiOperation({ summary: 'List instances — admin sees all, tenant sees own' })
  findAll(@CurrentUser() user: SafeUser) {
    return this.service.findAll(user);
  }

  @Get('queued')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'List ACTIVE instances awaiting deployment (agent endpoint)' })
  findQueued() {
    return this.service.findQueued();
  }

  @Get(':id/services')
  @ApiOperation({ summary: 'List runtime services for an instance — admin any, tenant own only' })
  findServices(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: SafeUser) {
    return this.service.findServices(id, user);
  }

  @Patch(':id/services/:sid')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update runtime service status/metadata (deployment-agent endpoint)' })
  updateInstanceService(
    @Param('id', ParseIntPipe) id: number,
    @Param('sid', ParseIntPipe) sid: number,
    @Body() dto: UpdateInstanceServiceDto,
  ) {
    return this.service.updateInstanceService(id, sid, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get instance details' })
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: SafeUser) {
    return this.service.findById(id, user);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.TENANT)
  @ApiOperation({ summary: 'Request a new instance (tenant)' })
  request(@CurrentUser() user: SafeUser, @Body() dto: RequestInstanceDto) {
    return this.service.request(user, dto);
  }

  @Post(':id/approve')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve an instance request (admin)' })
  approve(@Param('id', ParseIntPipe) id: number, @Body() dto: ApproveInstanceDto) {
    return this.service.approve(id, dto);
  }

  @Post(':id/reject')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject an instance request (admin)' })
  reject(@Param('id', ParseIntPipe) id: number, @Body() dto: RejectInstanceDto) {
    return this.service.reject(id, dto);
  }

  @Patch(':id/deployment')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update deployment metadata (admin)' })
  updateDeployment(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateDeploymentDto) {
    return this.service.updateDeployment(id, dto);
  }

  @Post(':id/suspend')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Suspend an active instance (admin)' })
  suspend(@Param('id', ParseIntPipe) id: number) {
    return this.service.suspend(id);
  }

  @Post(':id/terminate')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Terminate an instance (admin)' })
  terminate(@Param('id', ParseIntPipe) id: number) {
    return this.service.terminate(id);
  }
}
