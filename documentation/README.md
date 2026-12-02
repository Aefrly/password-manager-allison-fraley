# OpenSesame

OpenSesame is a locally hosted demo for saving website links and their associated usernames and passwords. Website and credential data is stored in SQLite.

**Security warning:** Passwords are stored as plaintext in the database, and the API has no authentication. Do not enter real, sensitive, or reused passwords.

## Project status

- **Production demo:** [OpenSesame](https://password-manager-zdzz.onrender.com)
- **Deployment:** Render configuration is maintained in `render.yaml`. This is a demo only; do not enter real credentials.
- **Repository:** [Aefrly/password-manager-allison-fraley](https://github.com/Aefrly/password-manager-allison-fraley)

## What it does

- Save a website name and URL, then open it in a new tab.
- Save a username and password for a website.
- See saved usernames and reveal or hide passwords in the browser.
- Store data locally in a SQLite database.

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
   node server/index.js
   ```

4. Visit [http://127.0.0.1:3000](http://127.0.0.1:3000). Keep the server running while using the app; press `Ctrl+C` in its terminal to stop it.

The server creates or updates `server/password-manager.sqlite` on startup. Existing encrypted credential records keep their usernames but their passwords are cleared during the one-time schema migration; re-enter those passwords using the prompt shown on each affected card. Do not open `source code/index.html` directly from the filesystem; the app needs the server API.

## Deploy to Render

The Render Blueprint configuration is in `render.yaml`. To deploy or recreate the service:

1. Push the changes to the GitHub branch you want Render to deploy.
2. In Render, create a Blueprint from this repository, or configure a Web Service with the settings below.
3. Use `npm_config_build_from_source=true npm ci` as the build command and `npm start` as the start command.
4. Set `HOST` to `0.0.0.0` if configuring the service manually. Render supplies `PORT`; no encryption-key environment variable is needed.
5. Once the service is live, open the [production demo](https://password-manager-zdzz.onrender.com).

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
          | fetch (JSON)
          v
Express server
  server/index.js, server/api-routes.js
          |
          | Sequelize models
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

- **Layered design:** UI rendering, HTTP calls, request handling, and persistence have separate modules.
- **API service module:** Network access is kept out of the UI event handlers and shared through `api-service.js`.
- **Relational model:** Each credential belongs to one website; a website can have multiple credentials.
- **Local-first storage:** SQLite keeps setup simple and avoids requiring an external database service.
- **Plaintext credential storage:** Passwords are stored directly in SQLite without encryption or a key. This is only appropriate for non-sensitive demo data.
- **Same-origin serving:** Express serves both the frontend and API, and the browser uses relative API paths so it works behind a hosted domain as well as locally. The server binds to `127.0.0.1` by default and binds to `0.0.0.0` when a deployment provides `PORT`; `HOST` can override either value.
- **Safe text rendering:** User-entered names and usernames are rendered as text rather than HTML.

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

The API has no authentication, and passwords are stored as plaintext. **Do not use the Render deployment with real or sensitive credentials.** It is an unauthenticated public demo; implementing and reviewing authentication and transport security is required before using it for private data. Render's local filesystem is also ephemeral by default, so data may not persist across restarts or redeploys.

## Tests

Run the unit, API integration, and database migration tests from the repository root:

```sh
npm test
```

The integration and migration tests use an in-memory SQLite database and do not modify the app's local or deployed database. See the [troubleshooting guide](./TROUBLESHOOTING.md) for test and deployment diagnostics.

## Troubleshooting

For detailed steps to diagnose test failures, API errors, SQLite issues, and Render deployment problems, see the [troubleshooting guide](./TROUBLESHOOTING.md).

| Problem | What to check |
| --- | --- |
| Page loads but data does not | Make sure the server is running and open the page from that server (not a `file://` URL). Check the browser console and server terminal. |
| Port is already in use | Stop the other process using the selected port or set `PORT` to an available port. |
| Dependency or SQLite install fails | Use Node.js 20.17.0 or later and run `npm ci`. If a native prebuilt package is unavailable, install your platform's compiler/build tools. |
| Bootstrap styling is missing | The Bootstrap stylesheet comes from jsDelivr; check network access. The project's own `styles.css` is served locally. |

## Known limitations

- No user accounts, sign-in, authorization, or master-password workflow.
- Passwords are stored unencrypted and are visible to anyone with database access.
- The API has no authentication, so it is unsafe for shared hosting or real credentials.
- SQLite on Render's default filesystem is ephemeral; hosted data is not durable without configuring persistent storage.
- Bootstrap depends on a third-party CDN.

## Possible future enhancements

- Add authentication and protect credential endpoints.
- Add password encryption and secure key management before storing real credentials.
- Add edit and delete operations for websites.
- Make the API URL configurable and add backend/browser integration tests.
- Capture and document the running UI using non-sensitive sample data.
- Revisit deployment only after designing a secure multi-user and transport-security model.