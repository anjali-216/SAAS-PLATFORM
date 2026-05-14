import {
  Body,
  Controller,
  Delete,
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
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AddFeatureDto } from './dto/add-feature.dto';
import { CreatePlanDto } from './dto/create-plan.dto';
import { CreatePlanServiceDto } from './dto/create-plan-service.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';
import { UpdatePlanServiceDto } from './dto/update-plan-service.dto';
import { PlansService } from './plans.service';

@ApiTags('plans')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('plans')
export class PlansController {
  constructor(private readonly service: PlansService) {}

  @Get()
  @ApiOperation({ summary: 'List all active plans' })
  findAll() {
    return this.service.findAll(false);
  }

  @Get('all')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'List all plans including inactive (admin)' })
  findAllAdmin() {
    return this.service.findAll(true);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get plan details with features' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findById(id);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Create a new plan (admin)' })
  create(@Body() dto: CreatePlanDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update a plan (admin)' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdatePlanDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Deactivate a plan — soft delete (admin)' })
  deactivate(@Param('id', ParseIntPipe) id: number) {
    return this.service.deactivate(id);
  }

  @Post(':id/features')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Add a feature to a plan (admin)' })
  addFeature(@Param('id', ParseIntPipe) id: number, @Body() dto: AddFeatureDto) {
    return this.service.addFeature(id, dto);
  }

  @Delete(':id/features/:featureId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Remove a feature from a plan (admin)' })
  removeFeature(
    @Param('id', ParseIntPipe) id: number,
    @Param('featureId', ParseIntPipe) featureId: number,
  ) {
    return this.service.removeFeature(id, featureId);
  }

  // ── plan_services ────────────────────────────────────────────────────────────

  @Get(':id/services')
  @ApiOperation({ summary: 'List services defined for a plan' })
  listServices(@Param('id', ParseIntPipe) id: number) {
    return this.service.findServicesByPlan(id);
  }

  @Post(':id/services')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Add a service definition to a plan (admin)' })
  createService(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreatePlanServiceDto,
  ) {
    return this.service.createService(id, dto);
  }

  @Patch(':id/services/:sid')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update a service definition on a plan (admin)' })
  updateService(
    @Param('id', ParseIntPipe) id: number,
    @Param('sid', ParseIntPipe) sid: number,
    @Body() dto: UpdatePlanServiceDto,
  ) {
    return this.service.updateService(id, sid, dto);
  }

  @Delete(':id/services/:sid')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Remove a service definition from a plan (admin)' })
  deleteService(
    @Param('id', ParseIntPipe) id: number,
    @Param('sid', ParseIntPipe) sid: number,
  ) {
    return this.service.deleteService(id, sid);
   
  }
}
