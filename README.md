# NestLedger

**[Open NestLedger on Railway](https://app-e0da1aceb00fc247.up.railway.app/)** ? [Screenshots](#screenshots) &middot; [Run locally](#run-locally)

![React](https://img.shields.io/badge/React-18-087ea4) ![Vite](https://img.shields.io/badge/Vite-7-646cff) ![Node.js](https://img.shields.io/badge/Node.js-22.13%2B-387a39) ![Express](https://img.shields.io/badge/Express-API-222222) ![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-00684a)

NestLedger helps people compare homes, workspaces and land for sale or rent across India. Search by city, draw a search area on the map, then compare up to three properties side by side.

> The Railway homepage is available, but the public catalogue returned HTTP 500 during the latest check. Use the local setup below to explore listings.

## Screenshots

![NestLedger homepage](nestledger-mern/docs/home.jpg)

| Search by location | Manage listings |
| --- | --- |
| ![Map search](nestledger-mern/docs/explore.jpg) | ![Owner dashboard](nestledger-mern/docs/dashboard.jpg) |

[Property details](nestledger-mern/docs/detail.jpg) &middot; [Mobile view](nestledger-mern/docs/mobile.jpg) &middot; [Dark mode](nestledger-mern/docs/list-dark.jpg)

## Features

- **Buyers and renters** can filter by budget, rank matches with NestMatch and track shortlisted properties in NestSpace.
- **Owners** can publish listings, update availability and respond to inquiries and visit requests.
- **Returning visitors** can revisit recent listings, save favorites and receive alerts about changes.

## Run locally

Open two PowerShell terminals at the **repository root**. On first use, complete the [Windows setup](nestledger-mern/README.md#windows-setup) and [database configuration](nestledger-mern/README.md#mongodb-atlas) first.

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

## Project files

| Directory | Contents |
| --- | --- |
| [Client](nestledger-mern/client/) | React pages, map views, components and browser tests |
| [Server](nestledger-mern/server/) | Express routes, Mongoose models and API tests |
| [Developer guide](nestledger-mern/README.md) | Environment variables, optional integrations, deployment and verification |
