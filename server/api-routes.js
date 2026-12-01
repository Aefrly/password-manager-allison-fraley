const express = require("express");

// Creates an Express router for the API routes
function createApiRouter({ Website, Credential }) {
    if (!Website || !Credential) {
        throw new Error("Website and Credential models are required");
    }

    const router = express.Router();

    router.get("/websites", async (request, response) => {
        const websites = await Website.findAll({ order: [["id", "ASC"]] });
        response.json(websites);
    });

    router.post("/websites", async (request, response) => {
        const { name, url } = request.body || {};
        if (typeof name !== "string" || !name.trim() || typeof url !== "string") {
            return response.status(400).json({ error: "Website name and URL are required" });
        }

        let parsedUrl;
        try {
            parsedUrl = new URL(url);
        } catch {
            return response.status(400).json({ error: "Website URL must be valid" });
        }
        if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
            return response.status(400).json({ error: "Website URL must begin with http:// or https://" });
        }

        const website = await Website.create({
            name: name.trim(),
            url: parsedUrl.href
        });
        response.status(201).json(website);
    });

    router.get("/credentials", async (request, response) => {
        const credentials = await Credential.findAll({
            attributes: [
                "id",
                "websiteId",
                "username",
                "password"
            ],
            include: [{
                model: Website,
                as: "website",
                attributes: ["name"]
            }],
            order: [["id", "ASC"]]
        });

        response.json(credentials.map((credential) => {
            const record = credential.get
                ? credential.get({ plain: true })
                : credential;
            return {
                id: record.id,
                websiteId: record.websiteId,
                websiteName: record.website.name,
                username: record.username,
                password: record.password
            };
        }));
    });

    router.post("/credentials", async (request, response) => {
        const { websiteId: websiteIdValue, username, password } = request.body || {};
        const websiteId = Number(websiteIdValue);
        if (
            websiteIdValue === undefined ||
            websiteIdValue === null ||
            websiteIdValue === "" ||
            !Number.isSafeInteger(websiteId) ||
            websiteId < 1
        ) {
            return response.status(400).json({ error: "A valid website ID is required" });
        }
        if (typeof username !== "string" || !username.trim()) {
            return response.status(400).json({ error: "Username or email is required" });
        }
        if (typeof password !== "string" || !password) {
            return response.status(400).json({ error: "Password is required" });
        }

        const website = await Website.findByPk(websiteId);
        if (!website) {
            return response.status(404).json({ error: "Website not found" });
        }

        const credential = await Credential.create({
            websiteId,
            username: username.trim(),
            password
        });

        response.status(201).json({
            id: credential.id,
            websiteId,
            websiteName: website.name,
            username: credential.username
        });
    });

    router.put("/credentials/:id", async (request, response) => {
        const { username, password } = request.body || {};
        if (typeof username !== "string" || !username.trim()) {
            return response.status(400).json({ error: "Username or email is required" });
        }
        if (typeof password !== "string" || !password) {
            return response.status(400).json({ error: "Password is required" });
        }

        const credential = await Credential.findByPk(request.params.id);
        if (!credential) {
            return response.status(404).json({ error: "Credential not found" });
        }

        credential.username = username.trim();
        credential.password = password;
        await credential.save();

        response.json({
            id: credential.id,
            websiteId: credential.websiteId,
            username: credential.username,
            password: credential.password
        });
    });

    router.delete("/credentials/:id", async (request, response) => {
        const credential = await Credential.findByPk(request.params.id);
        if (!credential) {
            return response.status(404).json({ error: "Credential not found" });
        }

        await credential.destroy();
        response.status(204).end();
    });

    return router;
}

module.exports = {
    createApiRouter
};
