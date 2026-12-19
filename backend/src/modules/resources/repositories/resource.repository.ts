import { database } from '../../../database/DatabaseManager(SingletonDesignPattern)';
import { FeatureInput, MaintenanceInput, OperatingHoursInput, ResourceInput, ResourceQuery, UpdateMaintenanceInput, UpdateResourceInput } from '../dto/resource.dto';
import { MaintenancePeriodRecord, OperatingHoursRecord, ResourceFeatureRecord, ResourceRecord } from '../entities/resource.entity';

export class ResourceRepository {
  async list(query: ResourceQuery): Promise<{ rows: ResourceRecord[]; total: number }> {
    const offset = (query.page - 1) * query.pageSize;
    const sortColumn = {
      resourceName: 'r.ResourceName',
      resourceCode: 'r.ResourceCode',
      resourceType: 'r.ResourceType',
      createdAt: 'r.CreatedAt'
    }[query.sortBy];
    const sortDirection = query.sortDirection.toUpperCase();

    const baseWhere = `
      (@search IS NULL OR r.ResourceCode LIKE @search OR r.ResourceName LIKE @search OR r.Description LIKE @search OR r.LocationDescription LIKE @search)
      AND (@resourceType IS NULL OR r.ResourceType = @resourceType)
      AND (@parentResourceId IS NULL OR r.ParentResourceID = @parentResourceId)
      AND (@capacityMin IS NULL OR r.Capacity >= @capacityMin)
      AND (@capacityMax IS NULL OR r.Capacity <= @capacityMax)
      AND (@isAccessible IS NULL OR r.IsAccessible = @isAccessible)
      AND (@isActive IS NULL OR r.IsActive = @isActive)
      AND (@feature IS NULL OR EXISTS (SELECT 1 FROM ResourceFeatures rf WHERE rf.ResourceID = r.ResourceID AND rf.FeatureName = @feature))
      AND (@featureValue IS NULL OR EXISTS (SELECT 1 FROM ResourceFeatures rf WHERE rf.ResourceID = r.ResourceID AND rf.FeatureName = @feature AND rf.FeatureValue = @featureValue))
      AND (@availableFrom IS NULL OR @availableTo IS NULL OR NOT EXISTS (
        SELECT 1 FROM Reservations res
        WHERE res.ResourceID = r.ResourceID
          AND res.Status NOT IN ('CANCELLED', 'REJECTED', 'NO_SHOW')
          AND res.StartDateTime < @availableTo AND res.EndDateTime > @availableFrom
      ))
      AND (@availableFrom IS NULL OR @availableTo IS NULL OR NOT EXISTS (
        SELECT 1 FROM MaintenancePeriods mp
        WHERE mp.ResourceID = r.ResourceID
          AND mp.Status IN ('SCHEDULED', 'IN_PROGRESS')
          AND mp.StartDateTime < @availableTo AND mp.EndDateTime > @availableFrom
      ))`;

    const params = {
      search: query.search ? `%${query.search}%` : null,
      resourceType: query.resourceType || null,
      parentResourceId: query.parentResourceId ?? null,
      capacityMin: query.capacityMin ?? null,
      capacityMax: query.capacityMax ?? null,
      isAccessible: query.isAccessible ?? null,
      isActive: query.isActive ?? null,
      feature: query.feature || null,
      featureValue: query.featureValue || null,
      availableFrom: query.availableFrom || null,
      availableTo: query.availableTo || null,
      offset,
      pageSize: query.pageSize
    };

    let rows: ResourceRecord[];
    let total: number;

    if (query.buildingId) {
      rows = await database.query<ResourceRecord>(
        `WITH ResourceTree AS (
           SELECT ResourceID, ParentResourceID, ResourceType, ResourceCode, ResourceName, Description, Capacity,
                  LocationDescription, IsAccessible, IsActive, CreatedAt, UpdatedAt, CreatedBy
           FROM Resources
           WHERE ResourceID = @buildingId
           UNION ALL
           SELECT r.ResourceID, r.ParentResourceID, r.ResourceType, r.ResourceCode, r.ResourceName, r.Description, r.Capacity,
                  r.LocationDescription, r.IsAccessible, r.IsActive, r.CreatedAt, r.UpdatedAt, r.CreatedBy
           FROM Resources r
           INNER JOIN ResourceTree rt ON rt.ResourceID = r.ParentResourceID
         )
         SELECT rt.* FROM ResourceTree rt
         WHERE ${baseWhere.replace(/r\./g, 'rt.')}
         ORDER BY ${sortColumn.replace(/r\./g, 'rt.')} ${sortDirection}
         OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
        { ...params, buildingId: query.buildingId }
      );
      const totalRows = await database.query<{ Total: number }>(
        `WITH ResourceTree AS (
           SELECT ResourceID, ParentResourceID FROM Resources WHERE ResourceID = @buildingId
           UNION ALL
           SELECT r.ResourceID, r.ParentResourceID FROM Resources r INNER JOIN ResourceTree rt ON rt.ResourceID = r.ParentResourceID
         )
         SELECT COUNT(*) AS Total FROM ResourceTree rt
         WHERE (@search IS NULL OR rt.ResourceCode LIKE @search OR rt.ResourceName LIKE @search OR rt.Description LIKE @search OR rt.LocationDescription LIKE @search)
           AND (@resourceType IS NULL OR rt.ResourceType = @resourceType)
           AND (@capacityMin IS NULL OR rt.Capacity >= @capacityMin)
           AND (@capacityMax IS NULL OR rt.Capacity <= @capacityMax)
           AND (@isAccessible IS NULL OR rt.IsAccessible = @isAccessible)
           AND (@isActive IS NULL OR rt.IsActive = @isActive)`,
        params
      );
      total = totalRows[0]?.Total || 0;
    } else {
      rows = await database.query<ResourceRecord>(
        `SELECT r.* FROM Resources r
         WHERE ${baseWhere}
         ORDER BY ${sortColumn} ${sortDirection}
         OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
        params
      );
      const totalRows = await database.query<{ Total: number }>(
        `SELECT COUNT(*) AS Total FROM Resources r WHERE ${baseWhere}`,
        params
      );
      total = totalRows[0]?.Total || 0;
    }

    return { rows, total };
  }

  async getById(resourceId: number): Promise<ResourceRecord | null> {
    const rows = await database.query<ResourceRecord>(
      'SELECT TOP 1 * FROM Resources WHERE ResourceID = @resourceId',
      { resourceId }
    );
    return rows[0] || null;
  }

  async getAll(): Promise<ResourceRecord[]> {
    return database.query<ResourceRecord>('SELECT * FROM Resources ORDER BY ResourceType, ResourceName');
  }

  async create(input: ResourceInput, createdBy: number): Promise<number> {
    const rows = await database.query<{ ResourceID: number }>(
      `INSERT INTO Resources
       (ParentResourceID, ResourceType, ResourceCode, ResourceName, Description, Capacity, LocationDescription, IsAccessible, IsActive, CreatedBy)
       OUTPUT INSERTED.ResourceID
       VALUES (@parentResourceId, @resourceType, @resourceCode, @resourceName, @description, @capacity, @locationDescription, @isAccessible, @isActive, @createdBy)`,
      {
        parentResourceId: input.parentResourceId ?? null,
        resourceType: input.resourceType,
        resourceCode: input.resourceCode,
        resourceName: input.resourceName,
        description: input.description || null,
        capacity: input.capacity ?? null,
        locationDescription: input.locationDescription || null,
        isAccessible: input.isAccessible ?? false,
        isActive: input.isActive ?? true,
        createdBy
      }
    );
    return rows[0].ResourceID;
  }

  async update(resourceId: number, input: UpdateResourceInput): Promise<void> {
    await database.query(
      `UPDATE Resources
       SET ParentResourceID = CASE WHEN @parentProvided = 1 THEN @parentResourceId ELSE ParentResourceID END,
           ResourceType = COALESCE(@resourceType, ResourceType),
           ResourceCode = COALESCE(@resourceCode, ResourceCode),
           ResourceName = COALESCE(@resourceName, ResourceName),
           Description = CASE WHEN @descriptionProvided = 1 THEN @description ELSE Description END,
           Capacity = CASE WHEN @capacityProvided = 1 THEN @capacity ELSE Capacity END,
           LocationDescription = CASE WHEN @locationProvided = 1 THEN @locationDescription ELSE LocationDescription END,
           IsAccessible = COALESCE(@isAccessible, IsAccessible),
           IsActive = COALESCE(@isActive, IsActive),
           UpdatedAt = SYSUTCDATETIME()
       WHERE ResourceID = @resourceId`,
      {
        resourceId,
        parentProvided: input.parentResourceId === undefined ? 0 : 1,
        parentResourceId: input.parentResourceId ?? null,
        resourceType: input.resourceType || null,
        resourceCode: input.resourceCode || null,
        resourceName: input.resourceName || null,
        descriptionProvided: input.description === undefined ? 0 : 1,
        description: input.description ?? null,
        capacityProvided: input.capacity === undefined ? 0 : 1,
        capacity: input.capacity ?? null,
        locationProvided: input.locationDescription === undefined ? 0 : 1,
        locationDescription: input.locationDescription ?? null,
        isAccessible: input.isAccessible ?? null,
        isActive: input.isActive ?? null
      }
    );
  }

  async setActive(resourceId: number, isActive: boolean): Promise<void> {
    await database.query(
      'UPDATE Resources SET IsActive = @isActive, UpdatedAt = SYSUTCDATETIME() WHERE ResourceID = @resourceId',
      { resourceId, isActive }
    );
  }

  async listFeatures(resourceId: number): Promise<ResourceFeatureRecord[]> {
    return database.query('SELECT * FROM ResourceFeatures WHERE ResourceID = @resourceId ORDER BY FeatureName', { resourceId });
  }

  async addFeature(resourceId: number, input: FeatureInput): Promise<number> {
    const rows = await database.query<{ ResourceFeatureID: number }>(
      `INSERT INTO ResourceFeatures (ResourceID, FeatureName, FeatureValue)
       OUTPUT INSERTED.ResourceFeatureID
       VALUES (@resourceId, @featureName, @featureValue)`,
      { resourceId, featureName: input.featureName, featureValue: input.featureValue || null }
    );
    return rows[0].ResourceFeatureID;
  }

  async deleteFeature(featureId: number): Promise<void> {
    await database.query('DELETE FROM ResourceFeatures WHERE ResourceFeatureID = @featureId', { featureId });
  }

  async listOperatingHours(resourceId: number): Promise<OperatingHoursRecord[]> {
    return database.query('SELECT * FROM OperatingHours WHERE ResourceID = @resourceId ORDER BY DayOfWeek', { resourceId });
  }

  async replaceOperatingHours(resourceId: number, input: OperatingHoursInput): Promise<void> {
    await database.transaction(async (request, createRequest) => {
      request.input('resourceId', resourceId);
      await request.query('DELETE FROM OperatingHours WHERE ResourceID = @resourceId');
      for (const hour of input.hours) {
        const rowRequest = createRequest();
        rowRequest.input('resourceId', resourceId);
        rowRequest.input('dayOfWeek', hour.dayOfWeek);
        rowRequest.input('openTime', hour.isClosed ? null : hour.openTime || null);
        rowRequest.input('closeTime', hour.isClosed ? null : hour.closeTime || null);
        rowRequest.input('isClosed', hour.isClosed ?? (!hour.openTime || !hour.closeTime));
        await rowRequest.query(
          'INSERT INTO OperatingHours (ResourceID, DayOfWeek, OpenTime, CloseTime, IsClosed) VALUES (@resourceId, @dayOfWeek, @openTime, @closeTime, @isClosed)'
        );
      }
    });
  }

  async listMaintenance(resourceId?: number, upcomingOnly = false): Promise<MaintenancePeriodRecord[]> {
    return database.query(
      `SELECT * FROM MaintenancePeriods
       WHERE (@resourceId IS NULL OR ResourceID = @resourceId)
         AND (@upcomingOnly = 0 OR (Status IN ('SCHEDULED', 'IN_PROGRESS') AND EndDateTime >= SYSUTCDATETIME()))
       ORDER BY StartDateTime`,
      { resourceId: resourceId ?? null, upcomingOnly: upcomingOnly ? 1 : 0 }
    );
  }

  async createMaintenance(resourceId: number, input: MaintenanceInput, createdBy: number): Promise<number> {
    const rows = await database.query<{ MaintenancePeriodID: number }>(
      `INSERT INTO MaintenancePeriods (ResourceID, StartDateTime, EndDateTime, Reason, Status, CreatedBy)
       OUTPUT INSERTED.MaintenancePeriodID
       VALUES (@resourceId, @startDateTime, @endDateTime, @reason, @status, @createdBy)`,
      {
        resourceId,
        startDateTime: input.startDateTime,
        endDateTime: input.endDateTime,
        reason: input.reason,
        status: input.status || 'SCHEDULED',
        createdBy
      }
    );
    return rows[0].MaintenancePeriodID;
  }

  async updateMaintenance(maintenanceId: number, input: UpdateMaintenanceInput): Promise<void> {
    await database.query(
      `UPDATE MaintenancePeriods
       SET StartDateTime = COALESCE(@startDateTime, StartDateTime),
           EndDateTime = COALESCE(@endDateTime, EndDateTime),
           Reason = COALESCE(@reason, Reason),
           Status = COALESCE(@status, Status)
       WHERE MaintenancePeriodID = @maintenanceId`,
      {
        maintenanceId,
        startDateTime: input.startDateTime ?? null,
        endDateTime: input.endDateTime ?? null,
        reason: input.reason || null,
        status: input.status || null
      }
    );
  }

  async cancelMaintenance(maintenanceId: number): Promise<void> {
    await database.query(
      "UPDATE MaintenancePeriods SET Status = 'CANCELLED' WHERE MaintenancePeriodID = @maintenanceId",
      { maintenanceId }
    );
  }

  async getMaintenanceById(maintenanceId: number): Promise<MaintenancePeriodRecord | null> {
    const rows = await database.query<MaintenancePeriodRecord>(
      'SELECT TOP 1 * FROM MaintenancePeriods WHERE MaintenancePeriodID = @maintenanceId',
      { maintenanceId }
    );
    return rows[0] || null;
  }

  async findByCode(resourceCode: string): Promise<ResourceRecord | null> {
    const rows = await database.query<ResourceRecord>(
      'SELECT TOP 1 * FROM Resources WHERE ResourceCode = @resourceCode',
      { resourceCode }
    );
    return rows[0] || null;
  }

  async getChildren(resourceId: number): Promise<ResourceRecord[]> {
    return database.query<ResourceRecord>(
      'SELECT * FROM Resources WHERE ParentResourceID = @resourceId ORDER BY ResourceType, ResourceName',
      { resourceId }
    );
  }

  async hasMaintenanceConflict(resourceId: number, startDateTime: Date, endDateTime: Date): Promise<MaintenancePeriodRecord | null> {
    const rows = await database.query<MaintenancePeriodRecord>(
      `SELECT TOP 1 * FROM MaintenancePeriods
       WHERE ResourceID = @resourceId
         AND Status IN ('SCHEDULED', 'IN_PROGRESS')
         AND StartDateTime < @endDateTime
         AND EndDateTime > @startDateTime`,
      { resourceId, startDateTime, endDateTime }
    );
    return rows[0] || null;
  }
}

export const resourceRepository = new ResourceRepository();
