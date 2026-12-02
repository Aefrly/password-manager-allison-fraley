const path = require("path");
const express = require("express");
const { sequelize, Website, Credential } = require("./models");
const { createApiRouter } = require("./api-routes");

const HOST = process.env.HOST || (process.env.PORT ? "0.0.0.0" : "127.0.0.1");
const PORT = Number(process.env.PORT || 3000);

async function migrateCredentialStorage(database = sequelize, credentialModel = Credential) {
    const queryInterface = database.getQueryInterface();
    const tables = await queryInterface.showAllTables();
    const hasCredentialsTable = tables.some((table) =>
        (typeof table === "string" ? table : table.tableName || table.name) === "Credentials"
    );
    if (!hasCredentialsTable) {
        return;
    }

    const columns = await queryInterface.describeTable("Credentials");
    const legacyColumns = ["passwordCiphertext", "passwordIv", "passwordAuthTag"];
    const hasLegacyColumns = legacyColumns.some((column) => columns[column]);
    if (!hasLegacyColumns) {
        return;
    }

    // Ciphertext cannot be read as plaintext; preserve account links, reset missing passwords, and drop legacy columns atomically.
    const transaction = await database.transaction();
    try {
        if (!columns.password) {
            await queryInterface.addColumn("Credentials", "password", {
                type: credentialModel.rawAttributes.password.type,
                allowNull: true,
                transaction
            });
            await database.query('UPDATE "Credentials" SET "password" = \'\'', { transaction });
        } else {
            await database.query('UPDATE "Credentials" SET "password" = \'\' WHERE "password" IS NULL', {
                transaction
            });
        }

        for (const column of legacyColumns) {
            if (columns[column]) {
                await queryInterface.removeColumn("Credentials", column, { transaction });
            }
        }

        await queryInterface.changeColumn("Credentials", "password", {
            type: credentialModel.rawAttributes.password.type,
            allowNull: false
        }, { transaction });
        await transaction.commit();
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
}

// Separate app assembly from startup so callers can inject isolated database models.
function createApp(websiteModel = Website, credentialModel = Credential) {
    const app = express();
    app.use(express.json({ limit: "32kb" }));
    app.use("/api", createApiRouter({ Website: websiteModel, Credential: credentialModel }));
    app.use("/images", express.static(path.join(__dirname, "..", "images")));
    app.use(express.static(path.join(__dirname, "..", "source code")));
    app.use((error, request, response, next) => {
        if (response.headersSent) {
            return next(error);
        }
        if (error.type === "entity.parse.failed") {
            return response.status(400).json({ error: "Request body must be valid JSON" });
        }
        console.error("API request failed:", error.message);
        return response.status(500).json({ error: "Internal server error" });
    });
    return app;
}

// Starts the Express server, migrating the database, and setting up routes
async function startServer() {
    await sequelize.authenticate();
    await migrateCredentialStorage();
    await sequelize.sync();

    const app = createApp();
    app.listen(PORT, HOST, () => {
        console.log(`OpenSesame server listening at http://${HOST}:${PORT}`);
    });
}

if (require.main === module) {
    startServer().catch((error) => {
        console.error("Unable to start OpenSesame server:", error.message);
        process.exitCode = 1;
    });
}

module.exports = { createApp, migrateCredentialStorage, startServer };
