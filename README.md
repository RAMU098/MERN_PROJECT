# NestLedger

**[Live demo on Railway](https://app-e0da1aceb00fc247.up.railway.app/)**

NestLedger is a real estate marketplace for buying and renting homes, workspaces and land across India. Buyers and renters can search by location, compare up to three listings and request visits. Owners can publish properties, update availability and respond to inquiries.

![NestLedger home page](nestledger-mern/docs/home.jpg)

## Explore the project

- [React frontend](nestledger-mern/client/) uses Vite and React Router.
- [Node.js backend](nestledger-mern/server/) serves an Express API and stores data in MongoDB through Mongoose.
- [Project guide](nestledger-mern/README.md) covers configuration, testing, API routes and deployment.

## Run locally

Install Node.js 22.13 or newer and npm. Start MongoDB 8 locally or configure a MongoDB Atlas connection.

From the repository root, run `cd nestledger-mern` and follow the [first-time Windows setup](nestledger-mern/README.md#windows-setup) to install dependencies and configure both environment files.

For subsequent starts, open two terminals at the repository root.

**Terminal 1 — API**

```powershell
cd nestledger-mern/server
npm run dev
```

**Terminal 2 — Web app**

```powershell
cd nestledger-mern/client
npm run dev
```

Open [NestLedger](http://localhost:5173) or the local URL printed by Vite. The API listens on port 5000 by default.
