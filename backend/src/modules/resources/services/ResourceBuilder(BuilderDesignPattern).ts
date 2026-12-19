import { badRequest } from '../../../shared/errors/AppError';
import { ResourceInput } from '../dto/resource.dto';

export class ResourceBuilder {
  private input: Partial<ResourceInput> = {};

  setParent(parentResourceId: number | null | undefined) {
    this.input.parentResourceId = parentResourceId ?? null;
    return this;
  }

  setType(resourceType: ResourceInput['resourceType']) {
    this.input.resourceType = resourceType;
    return this;
  }

  setCode(resourceCode: string) {
    this.input.resourceCode = resourceCode.trim();
    return this;
  }

  setName(resourceName: string) {
    this.input.resourceName = resourceName.trim();
    return this;
  }

  setDescription(description?: string | null) {
    this.input.description = description ?? null;
    return this;
  }

  setCapacity(capacity?: number | null) {
    this.input.capacity = capacity ?? null;
    return this;
  }

  setLocation(locationDescription?: string | null) {
    this.input.locationDescription = locationDescription ?? null;
    return this;
  }

  setAccessible(isAccessible: boolean) {
    this.input.isAccessible = isAccessible;
    return this;
  }

  setActive(isActive: boolean) {
    this.input.isActive = isActive;
    return this;
  }

  build(): ResourceInput {
    if (!this.input.resourceType) throw badRequest('Resource type is required');
    if (!this.input.resourceCode) throw badRequest('Resource code is required');
    if (!this.input.resourceName) throw badRequest('Resource name is required');
    if (this.input.capacity !== undefined && this.input.capacity !== null && this.input.capacity < 1) {
      throw badRequest('Capacity must be at least 1');
    }
    return this.input as ResourceInput;
  }
}

export function buildResource(input: ResourceInput): ResourceInput {
  const builder = new ResourceBuilder()
    .setParent(input.parentResourceId)
    .setType(input.resourceType)
    .setCode(input.resourceCode)
    .setName(input.resourceName)
    .setDescription(input.description)
    .setCapacity(input.capacity)
    .setLocation(input.locationDescription)
    .setAccessible(input.isAccessible ?? false)
    .setActive(input.isActive ?? true);
  return builder.build();
}
