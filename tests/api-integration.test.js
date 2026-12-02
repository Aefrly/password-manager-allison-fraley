/** @jest-environment node */

const { DataTypes, Sequelize } = require("sequelize");
const { createApp } = require("../server/index.js");

describe("API integration", () => {
    let sequelize;
    let Website;
    let Credential;
    let server;
    let origin;
    let baseUrl;

    async function request(path, method, body) {
        const options = { method };
        if (body !== undefined) {
            options.headers = { "Content-Type": "application/json" };
            options.body = JSON.stringify(body);
        }
        return fetch(`${baseUrl}${path}`, options);
    }

    beforeAll(async () => {
        sequelize = new Sequelize({
            dialect: "sqlite",
            storage: ":memory:",
            logging: false
        });
        Website = sequelize.define("Website", {
            name: { type: DataTypes.STRING, allowNull: false },
            url: { type: DataTypes.STRING, allowNull: false }
        });
        Credential = sequelize.define("Credential", {
            username: { type: DataTypes.STRING, allowNull: false },
            password: { type: DataTypes.TEXT, allowNull: false }
        });
        Website.hasMany(Credential, {
            as: "credentials",
            foreignKey: { name: "websiteId", allowNull: false },
            onDelete: "CASCADE"
        });
        Credential.belongsTo(Website, {
            as: "website",
            foreignKey: "websiteId"
        });
        await sequelize.sync();

        const app = createApp(Website, Credential);
        server = app.listen(0, "127.0.0.1");
        await new Promise((resolve, reject) => {
            server.once("listening", resolve);
            server.once("error", reject);
        });
        origin = `http://127.0.0.1:${server.address().port}`;
        baseUrl = `${origin}/api`;
    });

    beforeEach(async () => {
        await Credential.destroy({ where: {} });
        await Website.destroy({ where: {} });
    });

    afterAll(async () => {
        if (server) {
            await new Promise((resolve, reject) => {
                server.close((error) => error ? reject(error) : resolve());
            });
        }
        if (sequelize) {
            await sequelize.close();
        }
    });

    test("creates, reads, updates, and deletes website credentials", async () => {
        const websiteResponse = await request("/websites", "POST", {
            name: " Example ",
            url: "https://example.com"
        });
        expect(websiteResponse.status).toBe(201);
        const website = await websiteResponse.json();
        expect(website.name).toBe("Example");

        const websitesResponse = await request("/websites", "GET");
        await expect(websitesResponse.json()).resolves.toMatchObject([{
            id: website.id,
            name: "Example"
        }]);

        const credentialResponse = await request("/credentials", "POST", {
            websiteId: website.id,
            username: " user@example.com ",
            password: "initial-password"
        });
        expect(credentialResponse.status).toBe(201);
        const credential = await credentialResponse.json();
        expect(credential.id).toBeDefined();

        const listResponse = await request("/credentials", "GET");
        expect(listResponse.status).toBe(200);
        await expect(listResponse.json()).resolves.toEqual([{
            id: credential.id,
            websiteId: website.id,
            websiteName: "Example",
            username: "user@example.com",
            password: "initial-password"
        }]);

        const updateResponse = await request(`/credentials/${credential.id}`, "PUT", {
            username: "updated@example.com",
            password: "updated-password"
        });
        expect(updateResponse.status).toBe(200);
        await expect(updateResponse.json()).resolves.toMatchObject({
            username: "updated@example.com",
            password: "updated-password"
        });

        const updatedListResponse = await request("/credentials", "GET");
        await expect(updatedListResponse.json()).resolves.toMatchObject([{
            username: "updated@example.com",
            password: "updated-password"
        }]);

        const deleteResponse = await request(`/credentials/${credential.id}`, "DELETE");
        expect(deleteResponse.status).toBe(204);
        const emptyListResponse = await request("/credentials", "GET");
        await expect(emptyListResponse.json()).resolves.toEqual([]);
    });

    test("rejects malformed JSON with a client error", async () => {
        const response = await fetch(`${baseUrl}/websites`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{"
        });

        expect(response.status).toBe(400);
        await expect(response.json()).resolves.toEqual({
            error: "Request body must be valid JSON"
        });
    });

    test("serves the page and its image asset", async () => {
        const pageResponse = await fetch(origin);
        expect(pageResponse.status).toBe(200);
        expect(await pageResponse.text()).toContain("OpenSesame");

        const imageResponse = await fetch(`${origin}/images/magnifying-glass-graphic-clipart.webp`);
        expect(imageResponse.status).toBe(200);
        expect(imageResponse.headers.get("content-type")).toContain("image/webp");
    });

    test.each([
        [{}, 400],
        [{ name: " ", url: "https://example.com" }, 400],
        [{ name: "Example", url: "not a URL" }, 400],
        [{ name: "Example", url: "javascript:alert(1)" }, 400]
    ])("rejects invalid website input %j with status %i", async (body, expectedStatus) => {
        const response = await request("/websites", "POST", body);
        expect(response.status).toBe(expectedStatus);
        expect(await response.json()).toHaveProperty("error");
    });

    test.each([
        [{ websiteId: null, username: "user", password: "secret" }, 400],
        [{ websiteId: 1, username: " ", password: "secret" }, 400],
        [{ websiteId: 1, username: "user", password: "" }, 400]
    ])("rejects invalid credential input %j with status %i", async (body, expectedStatus) => {
        const response = await request("/credentials", "POST", body);
        expect(response.status).toBe(expectedStatus);
        expect(await response.json()).toHaveProperty("error");
    });

    test("returns not found for credentials linked to a missing website or credential", async () => {
        const createResponse = await request("/credentials", "POST", {
            websiteId: 9999,
            username: "user",
            password: "secret"
        });
        expect(createResponse.status).toBe(404);

        const updateResponse = await request("/credentials/9999", "PUT", {
            username: "user",
            password: "secret"
        });
        expect(updateResponse.status).toBe(404);

        const deleteResponse = await request("/credentials/9999", "DELETE");
        expect(deleteResponse.status).toBe(404);
    });

    test.each([
        [{ username: " ", password: "secret" }, 400],
        [{ username: "user", password: "" }, 400]
    ])("rejects invalid credential updates %j with status %i", async (body, expectedStatus) => {
        const website = await (await request("/websites", "POST", {
            name: "Example",
            url: "https://example.com"
        })).json();
        const credential = await (await request("/credentials", "POST", {
            websiteId: website.id,
            username: "user",
            password: "secret"
        })).json();

        const response = await request(`/credentials/${credential.id}`, "PUT", body);
        expect(response.status).toBe(expectedStatus);
        expect(await response.json()).toHaveProperty("error");
    });
});
