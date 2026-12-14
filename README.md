# NestLedger

**[Open NestLedger on Render](https://mern-project-5-qv6p.onrender.com/)** &middot; [API health](https://mern-project-5-qv6p.onrender.com/api/health) &middot; [Verification summary](#verification-summary) &middot; [Run locally](#run-locally)

![React](https://img.shields.io/badge/React-18-087ea4) ![Vite](https://img.shields.io/badge/Vite-7-646cff) ![Node.js](https://img.shields.io/badge/Node.js-22.13%2B-387a39) ![Express](https://img.shields.io/badge/Express-API-222222) ![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-00684a)

NestLedger helps people compare homes, workspaces and land for sale or rent across India. Search by city, draw a search area on the map, then compare up to three properties side by side.

Deploy updates to the existing Render service `MERN_PROJECT-5` from `main` using the repository root Dockerfile. Its secret file supplies `MONGODB_URI` and `JWT_SECRET`. A new service does not inherit those credentials. If startup reports `Set MONGODB_URI`, check the service name and its Environment settings before redeploying. Keep credentials out of Git.

## Verification summary

On 14 December 2026, all 65 API tests passed. A focused rerun of 56 account and property tests also passed. Vite built the client in memory.

| Review | Result |
| --- | --- |
| Listing permissions | Owners could edit and delete their listings. Another user received HTTP 403 for both actions. |
| Plot validation | The API rejected an unknown land category and returned a residential plot in a filtered search. |
| Test database isolation | The database guard rejected the development name and a name without the `_test` suffix. |
| Gallery accessibility | Mocked render checks confirmed thumbnail labels, selection states and reduced-motion settings. |

Windows blocked Playwright from writing its cache and results during setup. Live keyboard and screen reader behavior remains unverified. See the [detailed review](nestledger-mern/README.md#code0-development-experience).

## Features

- **Buyers and renters** can filter by budget, rank matches with NestMatch and track shortlisted properties in NestSpace.
- **Owners** can publish listings, update availability and respond to inquiries and visit requests.
- **Returning visitors** can revisit recent listings, save favorites and receive alerts about changes.

## Run locally

Complete the [Windows setup](nestledger-mern/README.md#windows-setup), then add your [MongoDB Atlas connection string](nestledger-mern/README.md#mongodb-atlas) to `nestledger-mern/server/.env`. The app uses the cloud database, so you can skip installing MongoDB locally.

Open two PowerShell terminals at the **repository root**.

**Terminal 1 - Express API**

~~~powershell
cd nestledger-mern/server
npm.cmd run dev
~~~

**Terminal 2 - React app**

~~~powershell
cd nestledger-mern/client
npm.cmd run dev -- --strictPort
~~~

Open [NestLedger](http://localhost:5173) or the [API reference](http://localhost:5173/api/docs/). Vite forwards API requests to port 5000. If port 5173 is busy, check for an existing Vite instance before starting another. Stop each process with Ctrl+C.

## Check the running app

Open [API health](http://localhost:5173/api/health) and check for `"api":"up"` and `"database":"connected"`. Then open [property listings](http://localhost:5173/api/properties) to confirm the API returns JSON.

Browser tests require local MongoDB even when the app uses Atlas. See [test commands and results](nestledger-mern/README.md#verification) and [Railway deployment](nestledger-mern/README.md#railway-deployment).

## Project files

| Directory | Contents |
| --- | --- |
| [Client](nestledger-mern/client/) | React pages, map views, components and browser tests |
| [Server](nestledger-mern/server/) | Express routes, Mongoose models and API tests |
| [Developer guide](nestledger-mern/README.md) | Environment variables, optional integrations, deployment and verification |
