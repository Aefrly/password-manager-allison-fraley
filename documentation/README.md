# OpenSesame

OpenSesame is a small web application for saving website links and associating each link with one or more usernames and passwords. It runs locally with Node.js or can be deployed as a Render web service. Website and credential records are stored in SQLite.

**Security warning:** Passwords are stored as plaintext in the database, and the API has no authentication. Do not enter real, sensitive, or reused passwords. The public Render demo is for demonstration data only.

## Project status

- **Production demo:** [OpenSesame](https://password-manager-zdzz.onrender.com)
- **Deployment:** Render configuration is maintained in `render.yaml`. This is a demo only; do not enter real credentials.
- **Repository:** [Aefrly/password-manager-allison-fraley](https://github.com/Aefrly/password-manager-allison-fraley)

## What it does

- Save a website name and URL, then open it in a new tab.
- Save a username and password for a website.
- See saved usernames and reveal or hide passwords in the browser.
- Store website and credential data in a SQLite database.

## Requirements

- Node.js **20.17.0 or later** (required by the installed `sqlite3` version).
- npm.
- Internet access for the Bootstrap stylesheet loaded from jsDelivr.

## Quick start

1. Clone the repository and enter its folder:

   ```sh
   git clone https://github.com/Aefrly/password-manager-allison-fraley.git
   cd password-manager-allison-fraley
   ```

2. Install dependencies:

   ```sh
   npm ci
   ```

3. Start the server:

   ```sh
   npm start
   ```

4. Visit [http://127.0.0.1:3000](http://127.0.0.1:3000). Keep the server running while using the app; press `Ctrl+C` in its terminal to stop it.

The server creates or updates `server/password-manager.sqlite` on startup. Existing encrypted credential records keep their usernames and website associations, but their old passwords cannot be decrypted by this plaintext version and are cleared during migration. Re-enter passwords using the prompt shown on each affected card. Do not open `source code/index.html` directly from the filesystem; the app needs the server API.

By default, the server listens on `127.0.0.1:3000`. Set `PORT` to use another port and `HOST` to override the bind address. Render supplies `PORT` automatically; the application binds to `0.0.0.0` when it is present. No encryption-key environment variable is required.

## Deploy to Render

The Render Blueprint configuration is in `render.yaml`. To deploy or recreate the service:

1. Connect the GitHub repository to Render and create a Blueprint from `render.yaml`, or configure a Node Web Service manually.
2. Use `npm_config_build_from_source=true npm ci` as the build command and `npm start` as the start command. The source-build option helps install SQLite's native module in Render's Linux environment.
3. Render supplies `PORT`; the server binds to `0.0.0.0` when that variable is present. No encryption-key environment variable is needed.
4. To gate deployments on the workflow, select **After CI Checks Pass** for Render's auto-deploy setting. Confirm that the GitHub Actions check has run and passed for the commit being deployed.
5. Once live, open the [production demo](https://password-manager-zdzz.onrender.com).

SQLite data on Render's default filesystem is ephemeral and may be lost when the service restarts or is recreated. The app stores passwords as plaintext, so use only non-sensitive demo data.

## How to use

1. Select **Add new website**.
2. Enter a name and a URL beginning with `http://` or `https://`, then submit.
3. Enter a username/email and password in the prompt for that website and choose **Save information**.
4. On the saved credential card, select **Show password** to reveal the password or **Hide password** to conceal it.
5. Select **Edit password** to replace the saved password, or **Delete password** to remove the saved username and password for that website.
6. Use the browser buttons to open official Chrome, Edge, or Firefox download pages in new tabs; these open in the browser currently displaying the app.
7. Select the website's **Open ...** link to open it in a new tab.

## Architecture

```text
Browser UI
  source code/index.html, styles.css, script.js
          |
          | api-service.js: fetch (JSON)
          v
Express server
  server/index.js: app assembly, middleware, static files
  server/api-routes.js: validation and API handlers
          |
          | Sequelize models and associations
          v
SQLite database
  server/password-manager.sqlite
```

| Component | Responsibility |
| --- | --- |
| `source code/index.html` and `styles.css` | Page structure and styling. Bootstrap CSS is loaded from jsDelivr. |
| `source code/script.js` | Form interactions and rendering website links and credential cards. |
| `source code/api-service.js` | Centralizes browser requests to the same-origin `/api` endpoints. |
| `server/index.js` | Migrates existing credential storage, initializes Sequelize, starts Express, and serves the frontend and API. The host and port can be configured through `HOST` and `PORT`. |
| `server/api-routes.js` | Validates website and credential requests and serves stored credentials. |
| `server/models.js` | Defines the Sequelize `Website` and `Credential` models and their one-to-many relationship. |

### Design patterns and decisions

- **Layered architecture:** The browser UI, HTTP client, Express routes, and database models are separated. This keeps interface changes from being coupled to SQL details and centralizes API validation.
- **API service module:** `api-service.js` owns `fetch` calls and request formatting. UI event handlers call named operations instead of duplicating endpoint and HTTP logic.
- **Factory and dependency injection:** `createApiRouter` receives the models it uses, while `createApp` assembles middleware and routes. This makes dependencies explicit and allows the server app to be composed separately from database startup.
- **Relational association:** A website has many credentials, and each credential belongs to a website. Storing `websiteId` as a foreign key avoids duplicating website details on every credential.
- **SQLite with Sequelize:** SQLite provides a simple file-backed database without a separate database server; Sequelize supplies model definitions, associations, and query methods.
- **Middleware pipeline:** Express middleware parses JSON, routes `/api` requests, serves the static UI and images, and handles errors in a consistent order.
- **Transactional, guarded migration:** Startup checks for legacy encrypted columns before changing the schema. The migration groups related schema changes in a transaction so a failure does not leave a partially migrated credentials table.
- **Same-origin serving:** Express serves both the frontend and API, and the browser uses relative API paths. This works locally and behind the deployed domain without separate CORS configuration.
- **Safe text rendering:** User-entered names and usernames are assigned through DOM `textContent` rather than interpreted as HTML.
- **Plaintext credential storage:** Passwords are stored directly in SQLite without encryption or a key. This matches the demo's current behavior but is not suitable for real credentials.

## API

Base URL: `/api` on the same origin as the app (locally, `http://127.0.0.1:3000/api`; production, `https://password-manager-zdzz.onrender.com/api`).

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/websites` | Return saved websites. |
| `POST` | `/websites` | Create a website. Body: `{"name":"Example","url":"https://example.com"}` |
| `GET` | `/credentials` | Return saved credentials, including plaintext passwords. |
| `POST` | `/credentials` | Create a credential. Body: `{"websiteId":1,"username":"name","password":"secret"}` |
| `PUT` | `/credentials/:id` | Update a credential's username and password. |
| `DELETE` | `/credentials/:id` | Delete a credential's username and password. |

The API has no authentication, and passwords are stored as plaintext. **Do not use the Render deployment with real or sensitive credentials.** It is an unauthenticated public demo; authentication, authorization, encrypted credential storage, and a durable database are necessary before considering private data. Render's local filesystem is ephemeral by default, so data may not persist across restarts or redeploys.

## Tests

Run the current automated tests from the repository root:

```sh
npm test
```

The remaining suite covers the browser API-service module, including successful requests, validation failures, and server errors. HTTP integration and database-migration suites are not currently included.

## Troubleshooting

| Problem | Likely cause and resolution |
| --- | --- |
| `npm` is blocked in PowerShell | PowerShell may select the restricted `npm.ps1` script. Run `npm.cmd ci`, `npm.cmd start`, or `npm.cmd test` instead. |
| Install reports an unsupported Node version | Install Node.js 20.17.0 or later, then check `node --version`. The CI workflow also uses Node 20.17. |
| `npm ci` fails while installing SQLite | Confirm Node is supported and that the lockfile is present. On Render, use the configured build command `npm_config_build_from_source=true npm ci`; on a local machine, install the platform's native build tools if npm cannot use a compatible prebuilt SQLite module. |
| The server exits or says the port is in use | Choose a free port by setting `PORT` (PowerShell: `$env:PORT=3001`; POSIX shell: `PORT=3001 npm start`) and restart. On Render, leave `PORT` to Render; the server reads it automatically. |
| Page appears but websites or credentials do not load | Start the app with `npm start` and open the URL printed by the server, not the HTML file directly. Check the browser developer console and the server terminal for `/api/websites` or `/api/credentials` errors. |
| Saved information disappears after a local reset | Local data is stored in `server/password-manager.sqlite`. Do not delete that file if you want to keep its data. |
| Existing password is blank after upgrading from encrypted storage | This is expected: the old ciphertext cannot be read by the plaintext version. The username and website association are retained; re-enter the password on its credential card. |
| Render data disappears after restart or redeploy | Render's default filesystem is ephemeral. Configure persistent storage or an external database for durable data; the current demo does not do this automatically. |
| Render says no port was found | Use `npm start` as the start command and ensure the service listens on Render's `PORT`. The app uses `0.0.0.0` when `PORT` is present. |
| Render deploys before CI passes, or does not deploy | Set auto-deploy to **After CI Checks Pass** in Render. Check the GitHub Actions workflow for the exact commit and make sure it completed successfully. |
| Bootstrap styles are missing | Bootstrap is loaded from jsDelivr. Check internet access and the browser console; the project's own `styles.css` is served by the app. |

## Known limitations

- No user accounts, sign-in, authorization, or master-password workflow.
- Passwords are stored unencrypted and are visible to anyone with database access.
- The API has no authentication, so it is unsafe for shared hosting or real credentials.
- SQLite on Render's default filesystem is ephemeral; hosted data is not durable without configuring persistent storage.
- Bootstrap depends on a third-party CDN.

## Possible future enhancements

- Add authentication and authorization for the API.
- Replace plaintext storage with a reviewed encryption and key-management design before storing real credentials.
- Use a durable managed database for hosted deployments.
- Add edit and delete operations for websites.
- Add HTTP integration and migration tests.