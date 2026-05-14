import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AddFeatureDto } from './dto/add-feature.dto';
import { CreatePlanDto } from './dto/create-plan.dto';
import { CreatePlanServiceDto } from './dto/create-plan-service.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';
import { UpdatePlanServiceDto } from './dto/update-plan-service.dto';
import { PlanFeature, PlanService, PlansRepository, PlanWithFeatures } from './plans.repository';

@Injectable()
export class PlansService {
  constructor(private readonly repo: PlansRepository) {}

  findAll(includeInactive = false) {
    return this.repo.findAll(includeInactive);
  }

  async findById(id: number): Promise<PlanWithFeatures> {
    const plan = await this.repo.findById(id);
    if (!plan) throw new NotFoundException(`Plan ${id} not found`);
    return plan;
  }

  async create(dto: CreatePlanDto): Promise<PlanWithFeatures> {
    const planId = await this.repo.create({
      name: dto.name,
      description: dto.description,
      price: dto.price,
      billing_cycle: dto.billing_cycle,
    });

    if (dto.features?.length) {
      for (const f of dto.features) {
        await this.repo.addFeature(planId, f.feature_name, f.feature_value);
      }
    }

    return this.findById(planId);
  }

  async update(id: number, dto: UpdatePlanDto): Promise<PlanWithFeatures> {
    await this.findById(id);
    await this.repo.update(id, {
      name: dto.name,
      description: dto.description,
      price: dto.price,
      billing_cycle: dto.billing_cycle,
      is_active: dto.is_active !== undefined ? (dto.is_active ? 1 : 0) : undefined,
    });
    return this.findById(id);
  }

  async deactivate(id: number): Promise<void> {
    await this.findById(id);
    await this.repo.update(id, { is_active: 0 });
  }

  async addFeature(planId: number, dto: AddFeatureDto): Promise<PlanFeature> {
    await this.findById(planId);
    const featureId = await this.repo.addFeature(planId, dto.feature_name, dto.feature_value);
    return { id: featureId, plan_id: planId, feature_name: dto.feature_name, feature_value: dto.feature_value };
  }

  async removeFeature(planId: number, featureId: number): Promise<void> {
    await this.findById(planId);
    await this.repo.removeFeature(featureId);
  }

  // ── plan_services ────────────────────────────────────────────────────────────

  async findServicesByPlan(planId: number): Promise<PlanService[]> {
    await this.findById(planId);
    return this.repo.findServicesByPlan(planId);
  }

  async createService(planId: number, dto: CreatePlanServiceDto): Promise<PlanService> {
    await this.findById(planId);

    const existing = await this.repo.findServicesByPlan(planId);
    if (existing.some((s) => s.service_name === dto.service_name)) {
      throw new ConflictException(`Service '${dto.service_name}' already exists on plan ${planId}`);
    }

    const serviceId = await this.repo.createService(planId, dto);
    const service = await this.repo.findServiceById(serviceId);
    return service!;
  }

  async updateService(planId: number, sid: number, dto: UpdatePlanServiceDto): Promise<PlanService> {
    await this.findById(planId);
    const service = await this.repo.findServiceById(sid);
    if (!service || service.plan_id !== planId) {
      throw new NotFoundException(`Service ${sid} not found on plan ${planId}`);
    }
    await this.repo.updateService(sid, dto);
    return (await this.repo.findServiceById(sid))!;
  }

  async deleteService(planId: number, sid: number): Promise<void> {
    await this.findById(planId);
    const service = await this.repo.findServiceById(sid);
    if (!service || service.plan_id !== planId) {
      throw new NotFoundException(`Service ${sid} not found on plan ${planId}`);
    }
    await this.repo.deleteService(sid);
  }
}
