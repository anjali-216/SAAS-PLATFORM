import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { allocateGrpcHostPort, allocateHostPort } from '../common/utils/port-allocator';
import { Role } from '../common/enums/role.enum';
import { PlansRepository } from '../plans/plans.repository';
import { SafeUser } from '../users/users.repository';
import { ApproveInstanceDto } from './dto/approve-instance.dto';
import { RejectInstanceDto } from './dto/reject-instance.dto';
import { RequestInstanceDto } from './dto/request-instance.dto';
import { UpdateDeploymentDto } from './dto/update-deployment.dto';
import { UpdateInstanceServiceDto } from './dto/update-instance-service.dto';
import { InstanceService, InstanceServiceStatus, InstancesRepository, InstanceWithDetails } from './instances.repository';

@Injectable()
export class InstancesService {
  constructor(
    private readonly repo: InstancesRepository,
    private readonly plansRepo: PlansRepository,
  ) {}

  findAll(user: SafeUser): Promise<InstanceWithDetails[]> {
    if (user.role === Role.ADMIN) return this.repo.findAll();
    return this.repo.findByTenant(user.id);
  }

  findQueued(): Promise<InstanceWithDetails[]> {
    return this.repo.findQueued();
  }

  async findById(id: number, user: SafeUser): Promise<InstanceWithDetails> {
    const instance = await this.repo.findById(id);
    if (!instance) throw new NotFoundException(`Instance ${id} not found`);
    if (user.role !== Role.ADMIN && instance.tenant_id !== user.id) {
      throw new ForbiddenException('Access denied');
    }
    return instance;
  }

  async request(user: SafeUser, dto: RequestInstanceDto): Promise<InstanceWithDetails> {
    const plan = await this.plansRepo.findById(dto.plan_id);
    if (!plan || !plan.is_active) throw new NotFoundException('Plan not found or inactive');

    const conflict = await this.repo.findActiveBySubdomain(dto.subdomain);
    if (conflict) throw new ConflictException(`Subdomain '${dto.subdomain}' is already taken`);

    const id = await this.repo.create({
      tenant_id: user.id,
      plan_id: dto.plan_id,
      subdomain: dto.subdomain,
      region: dto.region,
      deployment_config: dto.deployment_config,
    });

    return (await this.repo.findById(id))!;
  }

  async approve(id: number, dto: ApproveInstanceDto): Promise<InstanceWithDetails> {
    const instance = await this.repo.findById(id);
    if (!instance) throw new NotFoundException(`Instance ${id} not found`);
    if (instance.status !== 'PENDING') {
      throw new ConflictException(`Cannot approve — instance is already '${instance.status}'`);
    }

    const planServices = await this.plansRepo.findServicesByPlan(instance.plan_id);

    await this.repo.updateStatus(id, 'ACTIVE', {
      approved_at: new Date(),
      deployment_url: dto.deployment_url,
      deployment_config: dto.deployment_config,
    });

    for (let i = 0; i < planServices.length; i++) {
      const svc = planServices[i];
      await this.repo.createInstanceService({
        instance_id: id,
        service_name: svc.service_name,
        docker_image: svc.docker_image,
        git_tag: svc.git_tag,
        host_port: allocateHostPort(id, i),
        grpc_host_port: svc.grpc_port !== null ? allocateGrpcHostPort(id, i) : null,
        internal_port: svc.internal_port,
        grpc_internal_port: svc.grpc_port ?? null,
      });
    }

    return (await this.repo.findById(id))!;
  }

  async reject(id: number, dto: RejectInstanceDto): Promise<InstanceWithDetails> {
    const instance = await this.repo.findById(id);
    if (!instance) throw new NotFoundException(`Instance ${id} not found`);
    if (instance.status !== 'PENDING') {
      throw new ConflictException(`Cannot reject — instance is already '${instance.status}'`);
    }

    await this.repo.updateStatus(id, 'REJECTED', {
      rejected_at: new Date(),
      rejection_reason: dto.reason,
    });

    return (await this.repo.findById(id))!;
  }

  async updateDeployment(id: number, dto: UpdateDeploymentDto): Promise<InstanceWithDetails> {
    const instance = await this.repo.findById(id);
    if (!instance) throw new NotFoundException(`Instance ${id} not found`);
    await this.repo.updateDeployment(id, dto);
    return (await this.repo.findById(id))!;
  }

  async suspend(id: number): Promise<InstanceWithDetails> {
    const instance = await this.repo.findById(id);
    if (!instance) throw new NotFoundException(`Instance ${id} not found`);
    if (instance.status !== 'ACTIVE') {
      throw new ConflictException('Only ACTIVE instances can be suspended');
    }
    await this.repo.updateStatus(id, 'SUSPENDED');
    return (await this.repo.findById(id))!;
  }

  async terminate(id: number): Promise<InstanceWithDetails> {
    const instance = await this.repo.findById(id);
    if (!instance) throw new NotFoundException(`Instance ${id} not found`);
    if (instance.status === 'TERMINATED') {
      throw new ConflictException('Instance is already terminated');
    }
    await this.repo.updateStatus(id, 'TERMINATED');
    return (await this.repo.findById(id))!;
  }

  async findServices(instanceId: number, user: SafeUser): Promise<InstanceService[]> {
    const instance = await this.repo.findById(instanceId);
    if (!instance) throw new NotFoundException(`Instance ${instanceId} not found`);
    if (user.role !== Role.ADMIN && instance.tenant_id !== user.id) {
      throw new ForbiddenException('Access denied');
    }
    return this.repo.findServicesByInstance(instanceId);
  }

  async updateInstanceService(
    instanceId: number,
    sid: number,
    dto: UpdateInstanceServiceDto,
  ): Promise<InstanceService> {
    const instance = await this.repo.findById(instanceId);
    if (!instance) throw new NotFoundException(`Instance ${instanceId} not found`);

    const service = await this.repo.findInstanceServiceById(sid);
    if (!service || service.instance_id !== instanceId) {
      throw new NotFoundException(`Service ${sid} not found on instance ${instanceId}`);
    }

    const newStatus = (dto.status ?? service.status) as InstanceServiceStatus;
    await this.repo.updateInstanceServiceStatus(sid, newStatus, {
      deployment_path: dto.deployment_path,
      service_url: dto.service_url,
      container_name: dto.container_name,
      health_status: dto.health_status,
    });

    return (await this.repo.findInstanceServiceById(sid))!;
  }
}
