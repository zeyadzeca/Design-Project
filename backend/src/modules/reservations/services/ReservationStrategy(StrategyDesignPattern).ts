import { badRequest } from '../../../shared/errors/AppError';
import { ResourceRecord } from '../../resources/entities/resource.entity';

export interface ReservationStrategyContext {
  resource: ResourceRecord;
  parentResource?: ResourceRecord | null;
  attendeeCount: number;
}

export interface ReservationStrategy {
  readonly name: string;
  validate(context: ReservationStrategyContext): void;
}

class RoomReservationStrategy implements ReservationStrategy {
  readonly name = 'ROOM';
  validate({ resource, attendeeCount }: ReservationStrategyContext) {
    if (resource.Capacity && attendeeCount > resource.Capacity) {
      throw badRequest(`Attendee count exceeds room capacity of ${resource.Capacity}`);
    }
  }
}

class EquipmentReservationStrategy implements ReservationStrategy {
  readonly name = 'EQUIPMENT';
  validate({ resource, parentResource, attendeeCount }: ReservationStrategyContext) {
    const capacity = parentResource?.Capacity ?? resource.Capacity;
    if (capacity && attendeeCount > capacity) {
      throw badRequest(`Attendee count exceeds equipment location capacity of ${capacity}`);
    }
  }
}

class BuildingReservationStrategy implements ReservationStrategy {
  readonly name = 'BUILDING';
  validate() {
    throw badRequest('Buildings cannot be reserved directly; reserve a room or equipment item instead');
  }
}

class DefaultReservationStrategy implements ReservationStrategy {
  readonly name = 'DEFAULT';
  validate() {}
}

const strategies: Record<string, ReservationStrategy> = {
  BUILDING: new BuildingReservationStrategy(),
  ROOM: new RoomReservationStrategy(),
  EQUIPMENT: new EquipmentReservationStrategy()
};

export function getReservationStrategy(resourceType: string): ReservationStrategy {
  return strategies[resourceType] || new DefaultReservationStrategy();
}
