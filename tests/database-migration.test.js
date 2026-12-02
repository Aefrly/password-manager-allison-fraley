/** @jest-environment node */

const { DataTypes, QueryTypes, Sequelize } = require("sequelize");
const { migrateCredentialStorage } = require("../server/index.js");

describe("credential storage migration", () => {
    test("preserves usernames and website IDs while clearing legacy encrypted passwords once", async () => {
        const database = new Sequelize({
            dialect: "sqlite",
            storage: ":memory:",
            logging: false
        });

        try {
            const queryInterface = database.getQueryInterface();
            await queryInterface.createTable("Websites", {
                id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
                name: { type: DataTypes.STRING, allowNull: false },
                url: { type: DataTypes.STRING, allowNull: false },
                createdAt: { type: DataTypes.DATE, allowNull: false },
                updatedAt: { type: DataTypes.DATE, allowNull: false }
            });
            await queryInterface.bulkInsert("Websites", [{
                id: 3,
                name: "Example",
                url: "https://example.com/",
                createdAt: new Date(),
                updatedAt: new Date()
            }]);
            await queryInterface.createTable("Credentials", {
                id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
                username: { type: DataTypes.STRING, allowNull: false },
                passwordCiphertext: { type: DataTypes.TEXT, allowNull: false },
                passwordIv: { type: DataTypes.STRING, allowNull: false },
                passwordAuthTag: { type: DataTypes.STRING, allowNull: false },
                websiteId: {
                    type: DataTypes.INTEGER,
                    allowNull: false,
                    references: { model: "Websites", key: "id" },
                    onDelete: "CASCADE",
                    onUpdate: "CASCADE"
                },
                createdAt: { type: DataTypes.DATE, allowNull: false },
                updatedAt: { type: DataTypes.DATE, allowNull: false }
            });
            await queryInterface.bulkInsert("Credentials", [{
                id: 7,
                username: "user@example.com",
                passwordCiphertext: "unreadable-ciphertext",
                passwordIv: "legacy-iv",
                passwordAuthTag: "legacy-tag",
                websiteId: 3,
                createdAt: new Date(),
                updatedAt: new Date()
            }]);

            const credentialModel = {
                rawAttributes: { password: { type: DataTypes.TEXT } }
            };
            await migrateCredentialStorage(database, credentialModel);

            const [credential] = await database.query(
                'SELECT "id", "username", "password", "websiteId" FROM "Credentials"',
                { type: QueryTypes.SELECT }
            );
            const columns = await queryInterface.describeTable("Credentials");

            expect(credential).toMatchObject({
                id: 7,
                username: "user@example.com",
                password: "",
                websiteId: 3
            });
            expect(columns.passwordCiphertext).toBeUndefined();
            expect(columns.passwordIv).toBeUndefined();
            expect(columns.passwordAuthTag).toBeUndefined();

            await database.query('UPDATE "Credentials" SET "password" = \'new-password\'');
            await migrateCredentialStorage(database, credentialModel);
            const [updatedCredential] = await database.query(
                'SELECT "password" FROM "Credentials"',
                { type: QueryTypes.SELECT }
            );
            expect(updatedCredential.password).toBe("new-password");
        } finally {
            await database.close();
        }
    });
});
