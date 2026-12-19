import { badRequest, conflict, notFound } from '../../../shared/errors/AppError';
import { paginated } from '../../../shared/utils/response';
import { resourceRepository } from '../repositories/resource.repository';
import { buildResource } from './ResourceBuilder(BuilderDesignPattern)';
import { buildResourceTree, ResourceNode } from './ResourceTree(CompositeDesignPattern)';
import {
  FeatureInput,
  MaintenanceInput,
  OperatingHoursInput,
  ResourceInput,
  ResourceQuery,
  ResourceStatusInput,
  UpdateMaintenanceInput,
  UpdateResourceInput
} from '../dto/resource.dto';
import { Response } from 'express';
import { MaintenancePeriodRecord, OperatingHoursRecord, ResourceRecord } from '../entities/resource.entity';

export class ResourceService {
  async list(query: ResourceQuery, res: Response) {
    const result = await resourceRepository.list(query);
    paginated(res, result.rows, query.page, query.pageSize, result.total);
  }

  async getTree(includeInactive = false) {
    const resources = await resourceRepository.getAll();
    const filtered = includeInactive ? resources : resources.filter((resource) => resource.IsActive);
    return serializeNodes(buildResourceTree(filtered));
  }

  async getDetails(resourceId: number) {
    const resource = await resourceRepository.getById(resourceId);
    if (!resource) throw notFound('Resource not found');

    const [features, operatingHours, maintenance, children] = await Promise.all([
      resourceRepository.listFeatures(resourceId),
      resourceRepository.listOperatingHours(resourceId),
      resourceRepository.listMaintenance(resourceId, true),
      resourceRepository.getChildren(resourceId)
    ]);

    return {
      ...resource,
      features,
      operatingHours,
      maintenance,
      children
    };
  }

  async create(input: ResourceInput, createdBy: number) {
    const built = buildResource(input);
    this.validateCapacityForType(built.resourceType, built.capacity ?? null);
    await this.validateHierarchy(built.resourceType, built.parentResourceId ?? null, null);
    const existing = await resourceRepository.findByCode(built.resourceCode);
    if (existing) throw conflict('Resource code already exists');
    const id = await resourceRepository.create(built, createdBy);
    return this.getDetails(id);
  }

  async update(resourceId: number, input: UpdateResourceInput) {
    const existing = await resourceRepository.getById(resourceId);
    if (!existing) throw notFound('Resource not found');

    const nextType = input.resourceType ?? existing.ResourceType;
    const nextParent = input.parentResourceId === undefined ? existing.ParentResourceID : input.parentResourceId;
    const nextCapacity = input.capacity === undefined ? existing.Capacity : input.capacity;
    this.validateCapacityForType(nextType, nextCapacity ?? null);
    await this.validateHierarchy(nextType, nextParent, resourceId);

    await resourceRepository.update(resourceId, input);
    return this.getDetails(resourceId);
  }

  async setStatus(resourceId: number, input: ResourceStatusInput) {
    await this.getDetails(resourceId);
    await resourceRepository.setActive(resourceId, input.isActive);
    return this.getDetails(resourceId);
  }

  async addFeature(resourceId: number, input: FeatureInput) {
    await this.getDetails(resourceId);
    const id = await resourceRepository.addFeature(resourceId, input);
    return resourceRepository.listFeatures(resourceId).then((features) => features.find((feature) => feature.ResourceFeatureID === id));
  }

  async listFeatures(resourceId: number) {
    await this.getDetails(resourceId);
    return resourceRepository.listFeatures(resourceId);
  }

  async deleteFeature(resourceId: number, featureId: number) {
    await this.getDetails(resourceId);
    const features = await resourceRepository.listFeatures(resourceId);
    if (!features.some((feature) => feature.ResourceFeatureID === featureId)) {
      throw notFound('Feature not found for this resource');
    }
    await resourceRepository.deleteFeature(featureId);
    return { deleted: true };
  }

  async getOperatingHours(resourceId: number): Promise<OperatingHoursRecord[]> {
    await this.getDetails(resourceId);
    return resourceRepository.listOperatingHours(resourceId);
  }

  async replaceOperatingHours(resourceId: number, input: OperatingHoursInput) {
    await this.getDetails(resourceId);
    const days = new Set(input.hours.map((hour) => hour.dayOfWeek));
    if (days.size !== input.hours.length) throw badRequest('Duplicate operating-hours day entries are not allowed');
    for (const hour of input.hours) {
      if (!hour.isClosed && (!hour.openTime || !hour.closeTime)) {
        throw badRequest(`Open and close times are required for day ${hour.dayOfWeek}`);
      }
      if (!hour.isClosed && hour.openTime && hour.closeTime && hour.openTime >= hour.closeTime) {
        throw badRequest(`Open time must be before close time for day ${hour.dayOfWeek}`);
      }
    }
    await resourceRepository.replaceOperatingHours(resourceId, input);
    return this.getOperatingHours(resourceId);
  }

  async listMaintenance(resourceId?: number, upcomingOnly = false): Promise<MaintenancePeriodRecord[]> {
    return resourceRepository.listMaintenance(resourceId, upcomingOnly);
  }

  async createMaintenance(resourceId: number, input: MaintenanceInput, createdBy: number) {
    await this.getDetails(resourceId);
    if (input.endDateTime <= input.startDateTime) throw badRequest('Maintenance end must be after start');
    const id = await resourceRepository.createMaintenance(resourceId, input, createdBy);
    return resourceRepository.getMaintenanceById(id);
  }

  async updateMaintenance(maintenanceId: number, input: UpdateMaintenanceInput) {
    const existing = await resourceRepository.getMaintenanceById(maintenanceId);
    if (!existing) throw notFound('Maintenance period not found');
    const start = input.startDateTime ?? existing.StartDateTime;
    const end = input.endDateTime ?? existing.EndDateTime;
    if (end <= start) throw badRequest('Maintenance end must be after start');
    await resourceRepository.updateMaintenance(maintenanceId, input);
    return resourceRepository.getMaintenanceById(maintenanceId);
  }

  async cancelMaintenance(maintenanceId: number) {
    const existing = await resourceRepository.getMaintenanceById(maintenanceId);
    if (!existing) throw notFound('Maintenance period not found');
    await resourceRepository.cancelMaintenance(maintenanceId);
    return resourceRepository.getMaintenanceById(maintenanceId);
  }

  async assertBookable(resourceId: number, startDateTime: Date, endDateTime: Date) {
    const resource = await resourceRepository.getById(resourceId);
    if (!resource) throw notFound('Resource not found');
    if (!resource.IsActive) throw badRequest('Resource is inactive');

    const maintenance = await resourceRepository.hasMaintenanceConflict(resourceId, startDateTime, endDateTime);
    if (maintenance) {
      throw conflict(`Resource is under maintenance from ${maintenance.StartDateTime.toISOString()} to ${maintenance.EndDateTime.toISOString()}`);
    }

    const hours = await resourceRepository.listOperatingHours(resourceId);
    if (hours.length > 0) {
      this.assertWithinOperatingHours(hours, startDateTime, endDateTime);
    }
  }

  private assertWithinOperatingHours(hours: OperatingHoursRecord[], startDateTime: Date, endDateTime: Date) {
    const byDay = new Map(hours.map((hour) => [hour.DayOfWeek, hour]));
    const cursor = new Date(startDateTime);
    cursor.setHours(0, 0, 0, 0);
    const lastDay = new Date(endDateTime);
    lastDay.setHours(0, 0, 0, 0);

    while (cursor <= lastDay) {
      const day = cursor.getDay() === 0 ? 7 : cursor.getDay();
      const rule = byDay.get(day);
      if (!rule || rule.IsClosed || !rule.OpenTime || !rule.CloseTime) {
        throw badRequest(`Resource is closed on ${cursor.toDateString()}`);
      }
      cursor.setDate(cursor.getDate() + 1);
    }

    const startDay = byDay.get(startDateTime.getDay() === 0 ? 7 : startDateTime.getDay());
    const endDay = byDay.get(new Date(endDateTime.getTime() - 1).getDay() === 0 ? 7 : new Date(endDateTime.getTime() - 1).getDay());
    const toMinutes = (date: Date) => date.getHours() * 60 + date.getMinutes();
    const openStart = this.timeToMinutes(startDay!.OpenTime!);
    const closeStart = this.timeToMinutes(startDay!.CloseTime!);
    const openEnd = this.timeToMinutes(endDay!.OpenTime!);
    const closeEnd = this.timeToMinutes(endDay!.CloseTime!);

    if (toMinutes(startDateTime) < openStart || toMinutes(startDateTime) >= closeStart) {
      throw badRequest('Reservation starts outside operating hours');
    }
    const effectiveEnd = new Date(endDateTime.getTime() - 1);
    if (toMinutes(effectiveEnd) < openEnd || toMinutes(effectiveEnd) >= closeEnd) {
      throw badRequest('Reservation ends outside operating hours');
    }
  }

  private timeToMinutes(value: string | Date): number {
    if (value instanceof Date) {
      return value.getUTCHours() * 60 + value.getUTCMinutes();
    }
    const [hours, minutes] = value.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private validateCapacityForType(resourceType: string, capacity: number | null) {
    if (resourceType === 'EQUIPMENT' && capacity != null) {
      throw badRequest('Equipment is an individual asset and does not have a capacity; capacity belongs to rooms');
    }
  }

  private async validateHierarchy(resourceType: ResourceRecord['ResourceType'], parentResourceId: number | null, resourceId: number | null) {
    if (resourceType === 'BUILDING') {
      if (parentResourceId) throw badRequest('Buildings cannot have a parent resource');
      return;
    }
    if (!parentResourceId) {
      throw badRequest(`${resourceType} resources must belong to a parent resource`);
    }

    const parent = await resourceRepository.getById(parentResourceId);
    if (!parent) throw badRequest('Parent resource does not exist');
    if (!parent.IsActive && resourceId !== parent.ResourceID) throw badRequest('Parent resource is inactive');

    if (resourceType === 'ROOM' && parent.ResourceType !== 'BUILDING') {
      throw badRequest('Rooms must belong to a building');
    }
    if (resourceType === 'EQUIPMENT' && parent.ResourceType !== 'ROOM') {
      throw badRequest('Equipment must belong to a room');
    }

    if (resourceId && parentResourceId === resourceId) {
      throw badRequest('A resource cannot be its own parent');
    }

    if (resourceId && parentResourceId) {
      const all = await resourceRepository.getAll();
      const childrenByParent = new Map<number, number[]>();
      for (const resource of all) {
        if (resource.ParentResourceID) {
          childrenByParent.set(resource.ParentResourceID, [...(childrenByParent.get(resource.ParentResourceID) || []), resource.ResourceID]);
        }
      }
      const stack = [parentResourceId];
      const visited = new Set<number>();
      while (stack.length) {
        const current = stack.pop()!;
        if (current === resourceId) throw badRequest('Parent cannot be a descendant of this resource');
        if (visited.has(current)) continue;
        visited.add(current);
        stack.push(...(childrenByParent.get(current) || []));
      }
    }
  }
}

function serializeNodes(nodes: ResourceNode[]): any[] {
  return nodes.map((node) => ({
    ...node.resource,
    children: serializeNodes(node.children)
  }));
}

export const resourceService = new ResourceService();
