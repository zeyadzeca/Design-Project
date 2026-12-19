import { config } from '../config/AppConfig(SingletonDesignPattern)';
import { database } from './DatabaseManager(SingletonDesignPattern)';
import { hashPassword } from '../shared/utils/password';

async function main() {
  const email = config.seed.adminEmail.toLowerCase();
  const existing = await database.query<{ UserID: number }>('SELECT TOP 1 UserID FROM Users WHERE Email = @email', { email });

  let userId = existing[0]?.UserID;
  if (!userId) {
    const passwordHash = await hashPassword(config.seed.adminPassword);
    const inserted = await database.query<{ UserID: number }>(
      `INSERT INTO Users (FirstName, LastName, Email, PasswordHash, IsActive, IsEmailVerified)
       OUTPUT INSERTED.UserID
       VALUES (@firstName, @lastName, @email, @passwordHash, 1, 1)`,
      {
        firstName: config.seed.adminFirstName,
        lastName: config.seed.adminLastName,
        email,
        passwordHash
      }
    );
    userId = inserted[0].UserID;
    console.log(`Created admin user ${email} (UserID ${userId})`);
  } else {
    console.log(`Admin user ${email} already exists (UserID ${userId})`);
  }

  const role = await database.query<{ RoleID: number }>("SELECT TOP 1 RoleID FROM Roles WHERE RoleName = 'ADMIN'", {});
  if (role[0]) {
    await database.query(
      `IF NOT EXISTS (SELECT 1 FROM UserRoles WHERE UserID = @userId AND RoleID = @roleId)
       INSERT INTO UserRoles (UserID, RoleID, AssignedBy) VALUES (@userId, @roleId, @userId)`,
      { userId, roleId: role[0].RoleID }
    );
  }

  await database.close();
}

main().catch(async (error) => {
  console.error('Seed failed:', error);
  await database.close();
  process.exit(1);
});
