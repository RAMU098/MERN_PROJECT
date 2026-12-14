# NestLedger

**[Open NestLedger on Render](https://mern-project-5-qv6p.onrender.com/)** &middot; [Review results](#code0-development-experience) &middot; [Run locally](#run-locally)

![React](https://img.shields.io/badge/React-18-087ea4) ![Vite](https://img.shields.io/badge/Vite-7-646cff) ![Node.js](https://img.shields.io/badge/Node.js-22.13%2B-387a39) ![Express](https://img.shields.io/badge/Express-API-222222) ![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-00684a)

NestLedger helps people compare homes, workspaces and land for sale or rent across India. Search by city, draw a search area on the map, then compare up to three properties side by side.

Check [API health](https://mern-project-5-qv6p.onrender.com/api/health) for database connectivity and [the public catalogue](https://mern-project-5-qv6p.onrender.com/api/public-catalogue) for listing data.

## Code0 development experience

On 14 December 2026, Code-Zero reviewed the working tree and ran [account tests](server/src/tests/account.test.js) and [property tests](server/src/tests/properties.test.js) against a fresh local database. All 56 tests passed. The gallery render and database name checks below were separate, one-time checks.

| Review | What to check | Verification | Outcome |
|---|---|---|---|
| [Owner authorization](server/src/middleware/auth.js) | Compare listing edits and deletion by the owner and another user. | The other user received 403 for both actions. The owner's update persisted and deletion returned 204. | Passed for both roles tested. |
| [Plot validation](server/src/middleware/validate.js) | Try valid and unknown land categories. | The API rejected `Unknown` with 400, accepted a residential plot with 201 and returned it in a filtered search. | Passed for creation and filtering. |
| [Gallery accessibility](client/src/components/PropertyGallery.jsx) | Check thumbnail labels, selected state, keyboard configuration and reduced motion. | Rendered two photos with mocked Swiper and motion preferences. Both modes exposed labeled buttons and pressed states. Reduced motion disabled autoplay and set transition speed to zero. | Render checks passed. Live keyboard and screen reader behavior remain unverified. |
| [Test database isolation](server/src/tests/testDb.js) | Reject development and non-test database names before connecting. | The URI guard rejected the configured development name `dev_test` and the name `dev`. It accepted `fresh_test`. | All three name checks passed. |

## Run locally

Open two PowerShell terminals at the **repository root**. On first use, complete the [Windows setup](#windows-setup) and [database configuration](#mongodb-atlas) first.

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

## Windows setup

Use Node.js 22.13 or newer, npm and a MongoDB Atlas cluster. From the repository root, run `cd nestledger-mern` first. The following commands preserve existing environment files.

~~~powershell
Set-Location server
npm.cmd ci
if (!(Test-Path .env)) {
  Copy-Item .env.example .env
  node -e "const fs=require('fs');fs.writeFileSync('.env',fs.readFileSync('.env','utf8').replace('JWT_SECRET=', 'JWT_SECRET='+require('crypto').randomBytes(48).toString('hex')))"
}
Set-Location ../client
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
Set-Location ..
~~~

### MongoDB Atlas

The API connects directly to Atlas. You can run the app without a local MongoDB service.

1. In Atlas, select your cluster, create a database user with read and write access to the nestledger database, and allow your current IP address under Network Access.
2. Choose **Connect > Drivers > Node.js** and copy the connection string. In **server/.env**, replace the existing active MONGODB_URI line. Keep only one active URI.
3. Replace USER, PASSWORD and the entire example hostname with your Atlas database credentials and cluster hostname. Percent-encode special characters in the username and password. Remove any angle brackets around placeholders.

~~~dotenv
MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.example.mongodb.net/nestledger?retryWrites=true&w=majority
~~~

Keep JWT_SECRET at least 32 characters long and CLIENT_ORIGIN set to http://localhost:5173 for local development. Keep database credentials in server/.env only. Use a separate disposable database ending in _test for MONGODB_TEST_URI.

For sample properties in a development database, run `npm.cmd run seed` from the server folder. This writes to the configured database. Skip it when using existing data.

Return to the repository root and follow [Run locally](#run-locally). Restart the backend after editing server/.env.

### Render deployment

Deploy the main branch to the existing MERN_PROJECT-5 service. Leave the root directory blank and use the [repository Dockerfile](../Dockerfile). Express serves the React build and API on the same domain.

Set `MONGODB_URI`, a private `JWT_SECRET` of at least 32 characters, `NODE_ENV=production` and `CLIENT_ORIGIN` in the Render service environment or its `.env` secret file. Set the origin to the public HTTPS URL without a trailing slash. Allow the service's outbound IP in Atlas. Leave `VITE_API_URL` unset so the browser uses the same domain for API requests.

After deployment, check `/api/health` for a connected database and `/api/public-catalogue` for a JSON array. An empty array means there are no public listings to show.

### Environment variables

| File | Variable | Purpose |
|---|---|---|
| server/.env | PORT | 5000 by default |
| | MONGODB_URI | MongoDB Atlas connection string for the nestledger database |
| | MONGODB_TEST_URI | Disposable database ending in _test, different from development |
| | CLIENT_ORIGIN | Exact frontend origin, normally http://localhost:5173 |
| | JWT_SECRET | Random server-only secret of at least 32 characters |
| | SMTP_HOST, SMTP_PORT | Authenticated SMTP server with STARTTLS on 587 or TLS on 465 |
| | SMTP_USER, SMTP_PASS, EMAIL_FROM | Server-only login, password and permitted sender address |
| | NODE_ENV | Use production behind HTTPS to enable Secure cookies |
| | GOOGLE_CLIENT_ID | Web OAuth client ID checked by the server |
| client/.env | VITE_API_URL | Optional API origin without /api. Leave blank for same-origin proxy |
| | VITE_GOOGLE_CLIENT_ID | Optional public ID. If set it must match the server ID |
| | VITE_GOOGLE_MAPS_API_KEY | Restricted browser key |
| | VITE_GOOGLE_MAP_ID | JavaScript map ID for advanced markers. Defaults to a demo ID |

Never store private keys, database credentials or JWT secrets in VITE variables. Deploy the UI and API on the same site. JWT cookies are HttpOnly, SameSite=Lax and expire after seven days. Logout invalidates all active tokens for that user. To link an existing password account, sign in, open Profile, enter the current password and authenticate with the matching Google email. Linking revokes prior sessions. The Switch account action logs out and returns to Login for a new selection.

## Search and collaboration

Open **Discover** in the header.

- **NestMatch** ranks available listings separately for sale and rent. Selected criteria use budget 30, location 25, type 15, bedrooms 10, amenities 10 shared equally and workplace area 10. Divide earned points by selected weights and round to a percentage. Empty preferences leave the listing unranked. Missing facts earn zero. Preferences last for the page session. Workplace text matching does not establish a commute.
- **NestSpace** stores one private WorkspaceCard per account and property. Use the listing picker (hearts indicate favorites), save a collection name, note or rating, then drag between six stages or use the Stage selector. Save edits before moving. Board labels do not schedule visits. Share sends only public property IDs in groups of nine. Anyone with the link can access public listing details. QR codes are generated locally.
- **Explore** sends a longitude/latitude polygon to the existing 2dsphere index. Draw 3–60 corners without crossing edges. The update density overlay uses overlapping circles for stored coordinates updated within 30 days. Driving times require a Google Places selection and Maps JavaScript Routes access. Explicit route checks can generate up to 25 billable route requests. Unavailable routes are excluded when filtering. Approximate coordinates remain approximate.
- **NestVerify** accepts listing-owner JPEG/PNG scans, up to 4 MB and 16 MP. Sharp re-encodes to JPEG and strips metadata. ListingReview stores the image privately in MongoDB with decision history. Only the submitter and admins may download. Admins cannot decide their own submissions. A rejection needs a reason. Submit a new scan to request another review. No legal validation is implied. Use redacted test scans until operational retention, access monitoring and storage encryption controls are established.
- **Alerts** include saved-search matches, changes to favorites, messages, inquiry or visit activity, reminders and review decisions. Set preferences on /notifications. The API checks upcoming approved visits every five minutes for the next 24 hours. The calendar lists up to 100 recent visit requests by local date. Suggested times are unbooked starts over the next two weeks, subject to approval. Rescheduling returns a request to Pending. Unique indexes enforce one approved booking per property and exact start time. There is no duration-based overlap check.
- **Editor** builds editable descriptions locally using only specified fields. **Profile** supports email confirmation via the existing SMTP settings. The one-use code expires after 20 minutes. Verification is optional for existing accounts. Successful authenticated changes and sign-ins are recorded in AccountEvent for 90 days. This is activity history, not a tamper-proof compliance archive.

### API routes

Authenticated routes use the existing session cookie. GET /api/smart/space lists private cards. PUT or DELETE /api/smart/space/{id} uses a property ID and accepts stage (0–5), folder, note and rating (0–5). GET or PUT /api/smart/notices reads or updates muted categories. GET /api/smart/security returns sign-in activity. POST an empty object to request verification, then POST a code field to confirm. GET /api/activity/slots/{id} suggests times for a property. PUT /api/activity/reschedule/{id} accepts scheduledAt for a visit. POST /api/reviews/{id} accepts raw image bytes for a property. GET and PATCH on that path use the review ID to download or decide. Swagger lists generated route paths with generic JSON request schemas. See the route descriptions here for field constraints.

### Installation, deployment and checks

Run npm ci in client and server. Existing source setup and environment instructions follow. Keep server secrets out of the Vite environment. The startup validator checks the database URI scheme, JWT secret length, origin and optional Google client ID. No reseed is required.

The production build registers /sw.js on HTTPS or localhost. Browser installation support varies. The offline fallback stores the latest public snapshot of up to 50 listings from /api/public-catalogue plus two static fallback files. It excludes authentication responses, private documents, account pages and messages. Offline copies may be stale. Clear browser site data to remove them. Prices and availability must be reconfirmed online.

The supplied Compose configuration is a localhost demo. Export a unique JWT_SECRET of at least 32 characters and run docker compose up --build. Open http://localhost:8080. It uses an independent MongoDB volume, not the existing development database. Configure TLS, authenticated MongoDB, backups, per-environment origins and secure cookies before deployment. The GitHub Actions workflow installs dependencies, runs API tests against disposable MongoDB, builds Vite and runs Chromium. Docker and remote GitHub Actions execution were not verified locally. Live Google identity, route duration data and SMTP delivery require operator credentials.

## What you can do

- Search by city or title, switch between sale, rent and plots, filter by budget, type, availability, minimum bedrooms and land use, and sort by date or price. Filters live in the URL.
- Open a listing by MongoDB ID, explore photos, check specifications, see similar properties, post feedback and open a location in Google Maps.
- Register, log in, change your display name, save properties and publish your own. Open a listing from Dashboard to edit it or confirm deletion.
- Submit an inquiry through Contact. Administrators receive website messages on the dashboard. Property requests go to the listing owner and administrators. Requests on ownerless listings are handled by administrators.
- Compare up to three properties and revisit the last 20 listings opened on this browser. Signed-in history is stored in MongoDB. Guest history and comparisons are browser-local. Clear them from Tools. Favorites sync to MongoDB.
- Choose Grid, List or Map. Switch themes using the moon or sun icon. First visit follows the system preference.
- Estimate monthly loan payments using a fixed annual rate and monthly compounding, or enter a monthly income and preferred rent percentage. These estimates exclude fees and taxes.

## Architecture

React 18 and React Router 7 run in Vite 7. The client uses Inter, Playfair Display, DM Sans, Lucide, Framer Motion, GSAP and Swiper. The home slideshow rotates every 5.6 seconds. Reduced motion disables autoplay. Express routes validate input and pass requests to controllers. Mongoose 9 persists documents in MongoDB. The API uses bcrypt, signed JWT cookies, Helmet, an origin check and account rate limiting.

~~~text
client/
  public/images/       local representative photographs
  src/
    App.jsx            public and protected routes
    api/               JSON requests and error conversion
    context/           session, notifications, comparison, history and data fetching
    pages/             home, filtered lists, details, editor, accounts and information
    components/        shared forms, navigation, cards, gallery, map, reviews and dialogs
    styles/            base styles and marketplace theme
  tests/               Playwright setup and browser workflows
server/src/
  app.js, server.js    Express middleware and database-first startup
  config/              MongoDB connection
  routes/              properties and account endpoints
  controllers/         listing operations and authentication
  middleware/          authentication, ownership, validation and centralized errors
  models/              Property, User and Inquiry
  services/            SMTP delivery for password recovery
  seed/                additive demonstration data
  tests/               API integration suite and database guard
docs/                  screenshots and photo inventory
~~~

Client routes include /, /explore-map, /buy, /rent, /lands, /properties, /properties/:id, /about, /contact, /login and /register. Sign-in is required for /profile, /saved, /dashboard, /add and /properties/:id/edit. Additional routes include /properties/new, /favorites, /compare, /recently-viewed, /forgot-password and /reset-password/:token. The original /add and /saved URLs still work. Unknown paths including /404 show a recovery link. In production serve client/dist with an SPA rewrite to index.html and forward /api to Express before the rewrite.

## Email and new dependencies

Configure the SMTP variables in server/.env and restart Express. Use a verified sender. On /forgot-password enter the registered email. Only password accounts receive links. A random single-use token expires after 20 minutes. The server stores its SHA-256 digest, replaces the bcrypt hash on success and revokes existing sessions. The request returns a generic acceptance message to protect account privacy. Missing SMTP configuration returns 503. Use the same trusted CLIENT_ORIGIN for links and browser requests.

Nodemailer handles authenticated delivery. React Hook Form manages request and recovery form state. Fontsource supplies local DM Sans for controls. Sharp is a development dependency for generating three WebP sizes. Run `node scripts/photos.mjs` from client to regenerate copies. Keep the original JPEGs for fallback and reprocessing.

## Google Identity Services

1. In Google Cloud create or select a project. Under Google Auth Platform configure branding, support contact and audience. Add test users when the app is in testing.
2. Create an OAuth client of type Web application. Add http://localhost and http://localhost:5173 as authorized JavaScript origins, plus the exact HTTPS origin for deployment. The popup credential flow uses a JavaScript callback.
3. Set GOOGLE_CLIENT_ID in server/.env and VITE_GOOGLE_CLIENT_ID in client/.env to the same Google-issued public Web client ID. The browser reads only the public client ID from GET /api/account/google-config. The server uses google-auth-library to verify the signed token, audience and verified email and stores the Google subject. This flow does not require a client secret.
4. Restart both processes. The official Google Identity Services popup uses the browser’s Google sessions. Automatic selection is disabled. Account suggestions depend on Google and browser settings. NestLedger cannot enumerate browser accounts. Try a fresh account, refresh the profile and log out. Without a configured server client ID the Google button is disabled and password login remains available.

For a password account, sign in with the password first. Open Profile, choose Link my Google account, confirm the current password and select the same email. A Google email match alone cannot merge accounts. Logout revokes NestLedger sessions without signing the user out of Google.

From client, run `npm test -- --config=playwright.google.config.js` for the isolated Google flow suite. It uses a disposable database, provider callback fixtures and an ephemeral test certificate source. The real google-auth-library verifier checks the signed test tokens. This suite does not connect a live Google account or exercise Google's hosted chooser.

[Google web client setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) · [Backend token verification](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)

The ID-token flow uses google-auth-library to validate signatures, issuer, audience and expiry, and requires a verified email. No GOOGLE_CLIENT_SECRET is needed. The Maps integration uses browser APIs only, so GOOGLE_MAPS_SERVER_API_KEY is not used. Do not put a server key or OAuth secret in client/.env.

## Google Maps and Places

1. Enable billing, Maps JavaScript API, Geocoding API and Places API (New) in Cloud Console. Configure quotas and budget alerts.
2. Create a browser key. Restrict it to websites including http://localhost:5173/* and the exact deployed HTTPS host. Limit API access to the three services above. Create a JavaScript map ID in Map Management.
3. Set the Maps key and map ID in client/.env, restart Vite and open a listing with coordinates. Confirm a marker appears. Select a category to request up to five results. The search radius is 10 km for most categories and 50 km for airports. IT parks use text search biased toward the listing.
4. Nearby distances are only shown for independently verified, non-demo pins. No user-facing form grants verification. Browser geocoding results are approximate and do not update MongoDB. Results depend on Google coverage. Missing keys or service errors leave an external map link. Missing coordinates fall back to city search. The demo coordinates are approximate.

[Nearby Search](https://developers.google.com/maps/documentation/javascript/nearby-search) · [Key restrictions](https://developers.google.com/maps/api-security-best-practices)

## Explore and search

- Click a city on a card for the photo, address, directions and details. Explore Map loads all matching summaries and clusters markers with @googlemaps/markerclusterer. Select a card or price to synchronize the preview. Satellite, terrain, Street View and fullscreen depend on Google and device support. No boundaries have been inferred.
- Map results can use address geocoding when a key is configured. Search this area uses stored pins only. The map fallback shows a selectable list and external map links. Geocoding a large unfiltered result set can incur API charges. Restrict quotas in Cloud Console.
- Properties Near Me requests permission on click and posts the coordinates to the API. It uses straight-line distances to stored pins, including clearly labeled approximate pins. The device point is not stored in a URL, saved search or database. Reset clears the in-memory center. On denial use the location field instead.
- Homepage and Explore support pattern-based queries such as “Find a 3 BHK apartment in Hyderabad below 80 lakhs.” BHK means minimum bedrooms. Press Enter to parse a listing filter query. Suggestions use existing listing names and locations, popular cities, local recent terms and optional Google Places predictions. Clear browser site data to clear search terms.
- Use Save search on a filtered listing page. Dashboard includes saved searches, visit and inquiry alerts, profile links and recommendations. Reported properties appear only for administrators. Approved visits display as Confirmed. The embedded favorites array remains the single favorites store.
- Compare unit prices, features and map links. Download Brochure loads jsPDF and AutoTable on demand. Photos blocked by browser cross-origin policy fall back to labeled stock images. The document checklist is browser-local and is not legal verification. Click-to-email, phone and WhatsApp links use external apps. Only the in-app form records a message in the dashboard.

## Database and migration

Existing installs can run these commands from server after a backup.

~~~powershell
node src/migrations/locations.js
node src/migrations/locations.js --apply
node src/migrations/locations.js
~~~

The default run previews changes. Apply adds GeoJSON Point values in longitude, latitude order only for records with valid coordinate pairs and no location field. Existing coordinates and timestamps are preserved. The local run updated 8 of 23 records. The repeat found zero eligible. The remaining 15 have city search. A 2dsphere index supports nearby results. No fresh seed is needed for existing data. New seed entries include location information when available.

- Property adds address, locality, state, country, postalCode, locationStatus, location and contactMode. Coordinates are optional. Contact email and phone are hidden from public API responses unless their respective channel is explicitly enabled. Owners and admins retain editing access.
- SavedSearch contains an account and allowlisted filter query. Notification stores recipient, text and read state. PropertyReport stores reporter, listing, title, reason and resolution state. User.recent stores up to 20 IDs. A partial Visit index prevents duplicate active requests for the same visitor, listing and timestamp. Check for existing conflicts before deploying the index.


- Property keeps embedded contact and timestamped reviews. Additional optional fields include owner, demo, featured, images, amenities, area in ft², bedrooms, bathrooms, latitude, longitude, dimensions, facing, roadWidth in feet, landCategory and approval text. A plot uses propertyType Plot and Residential, Commercial, Industrial or Agricultural landCategory. Stored approval text is unverified.
- User holds a unique normalized email, display name, password hash or Google subject, role, token version and saved property IDs. Inquiry holds email, message and timestamps.
- No destructive migration is required. The original IDs remain valid. Legacy records can lack photos, specifications or coordinates. Only administrators can manage ownerless records. After verifying ownership and taking a backup, a database operator can assign the owner field to the correct User ObjectId in Compass. To appoint an administrator, explicitly set role to admin on a trusted registered user. Registration cannot set this field.
- The seed inserts missing title and city pairs with $setOnInsert. It leaves existing values and timestamps untouched. A fresh database receives 22 fictional properties including plots in Guntur, Shadnagar, Adibatla, Gachibowli, Chevella, Yadagirigutta and Shamshabad. Prior seed entries remain as originally stored. No legal, identity or ownership checks have been performed.
- Additional optional Property fields include furnishing, floorPlan (image URL), totalFloors, floorNumber, parking and nearbyInfrastructure. Area uses square feet. Plot price per square yard is nine times price divided by area. Compound indexes support type, land and price searches. No existing listing is automatically assigned to an owner.
- User also supports avatar, resetHash and resetExpires. Inquiry optionally references a property, sender and owner and records resolution. Visit stores sender, owner, title, listing, email, message, scheduledAt and status. A partial unique index prevents two approved visits for exactly the same listing and timestamp. Request times use browser local time converted to UTC. Review indexes before deploying with automatic index creation disabled.
- Demo listing photos and testimonials are illustrative. Use fictional public contact data during the assessment.

## REST API

Use JSON and retain the session cookie between requests. Success responses normally contain data. Errors contain error.code, error.message and error.details with field-level messages where available.

| Method | Path | Access and behavior |
|---|---|---|
| GET | /api/properties/suggestions?q= | Public city, title, type and address suggestions |
| GET | /api/properties?map=1 | Public listing summaries. Optional bounds=south,west,north,east |
| POST | /api/properties/nearby | latitude, longitude, radius (5, 10, 20 or 50 km), distance in metres |
| POST | /api/account/link-google | Authenticated matching credential and password |
| GET | /api/tools | Personal searches and notifications, plus open reports for admins |
| PUT | /api/tools/read | Mark notifications read |
| PUT / DELETE | /api/tools/recent/:id or /api/tools/recent | Record one visit to a page or clear history |
| POST / DELETE | /api/tools/searches or /api/tools/searches/:id | Save query or remove own search |
| POST / PUT | /api/tools/reports/:id | Report a property by property ID, or resolve a report by report ID as admin |
| GET | /api/health | Public, 200 or 503 |
| GET | /api/properties | Public, data array and count |
| GET | /api/properties/:id | Public, individual property |
| POST | /api/properties | Signed in, 201, owner assigned by server |
| PATCH | /api/properties/:id | Owner or admin, validates final merged record |
| DELETE | /api/properties/:id | Owner or admin, clears saved references, 204 |
| POST | /api/properties/:id/reviews | Public name, rating 1–5 and comment, 201 |
| POST | /api/account/register | name, email, password (8 characters minimum, 72 bytes maximum), 201 |
| POST | /api/account/login | email and password |
| POST | /api/account/google | credential containing Google ID token |
| GET / PATCH | /api/account/me | Current profile or update name |
| PUT | /api/account/saved/:id | Signed in, JSON boolean saved |
| POST | /api/account/logout | Signed in, 204 |
| POST | /api/account/forgot-password | email, 202 on acceptance |
| POST | /api/account/reset-password | token and password, 204 |
| GET | /api/activity | Signed in, latest 100 inquiries and 100 visits visible to the user |
| POST | /api/activity/inquiries/:propertyId | Signed in, message, 201 |
| POST | /api/activity/visits/:propertyId | Signed in, scheduledAt ISO date within 180 days and optional message, 201 |
| PATCH | /api/activity/inquiries/:id | Owner or admin, status Resolved |
| PATCH | /api/activity/visits/:id | Owner or admin can approve, decline, cancel or complete. Visitors can cancel pending or approved requests |
| POST | /api/account/contact | email and message, 204 |

Use page and limit (1–60) for paginated summaries with count, available, page and pages. Omitting both preserves the original full list. Additional filters include bathrooms, furnishing, amenity, facing, roadWidth, minArea, maxArea and comma-separated ids. Authenticated scope=mine or scope=saved filters before pagination. Admin users see all listings in the management dashboard. The home=1 query returns a summary of counts, top cities and five collections of up to three properties.

List parameters include search, listingType (Rent or Sale), availability (Available, Sold or Rented), propertyType, landCategory, bedrooms (minimum), minPrice, maxPrice and sort (newest, priceAsc or priceDesc). Invalid input returns 400, anonymous writes to protected endpoints 401, forbidden management 403, absent records 404, duplicate accounts 409 and throttling 429.

Example create body for a signed-in owner

~~~json
{
  "title": "Corner flat",
  "description": "Fictional listing with two balconies",
  "city": "Pune",
  "propertyType": "Apartment",
  "listingType": "Rent",
  "price": 24000,
  "bedrooms": 2,
  "area": 950,
  "contact": {"name": "Demo", "email": "demo@example.test", "phone": "1234567890"}
}
~~~

## Verification

Run from `nestledger-mern`. The API tests drop their database. Use a disposable `MONGODB_TEST_URI` ending in `_test`, separate from development. The default is `mongodb://127.0.0.1:27017/nestledger_test`.

Both Playwright suites require MongoDB on `127.0.0.1:27017` even if the app uses Atlas. Allow writes to the temporary cache and `client/test-results`.

~~~powershell
Set-Location server
npm.cmd test
Set-Location ../client
npx.cmd playwright install chromium --only-shell
npm.cmd test
npm.cmd test -- --config=playwright.google.config.js
npm.cmd run build
~~~

The API suite uses Node's native runner, Jest assertions and mocks, and Supertest. It drops the configured test database. Never use a shared or valuable database. Browser tests create a random local _test database, run Express and Vite on ports 5097 and 5197 and remove the database on teardown. Screenshots are refreshed under docs.

### Local checks on 14 December 2026

| Check | Result |
| --- | --- |
| API tests | 65 passed, 0 failed, 0 skipped on Node.js 22.24.0 |
| Running app | The homepage, `/api/health`, `/api/properties` and `/api/docs/` returned HTTP 200. Health reported a connected database. |
| Production build | Vite built the client in memory without writing deployment files. |
| Browser tests | Both suites stopped during setup because Windows denied writes to the cache and results directory. |

### Earlier verification results

| Check | Observed outcome on Windows, Node 22.24 and MongoDB 8.0 |
|---|---|
| API | 65 passed, 0 failed, including registration, hashing, invalid credentials, token revocation, mocked Google verification, ownership, favorites, land validation, inquiries, CRUD, reviews, password reset, visits, pagination and home statistics |
| Chromium | 18 passed in the full run. A subsequent three-test run passed including one additional workspace persistence test (19 distinct passing tests). Coverage includes saved searches, reporting, checklist persistence, city-only directions, mocked price markers, bounds filtering, permission denial, PDF download, natural search, comparison limits, persisted history, themes, visits, mocked Google button configuration, backgrounds, Google button availability, search, gallery thumbnails, fullscreen, map fallback, 375px layout, navigation, registration and create/save/edit/delete |
| Production build | Passed |
| Local seed | 16 existing, 7 added, 0 additional on repeat, 23 total |
| Location migration | 23 preserved, 8 points indexed, 0 pending on repeat |
| Brochure | Sample PDF rendered and checked for photo layout and map link |

## Reversible marketplace trial

[Open Insights](http://localhost:5173/insights)

Run npm ci in both client and server after pulling the changed lockfiles. Start Express and Vite as described above. No seed, migration or external AI key is required. Vite proxies WebSocket upgrades under /api. Production proxies must forward /api/realtime with the browser Origin matching CLIENT_ORIGIN. Use HTTPS and a same-site API for the session cookie. This trial uses a single Socket.IO server.

- Open NestAI to run a structured property search or compare two localities. Search uses the existing MongoDB filters and matches listing text for infrastructure. It cannot verify travel times or proximity. Speech recognition depends on browser support and starts only after pressing Speak.
- On Explore Map, select Draw area, click at least three corners, then apply. The polygon filters stored coordinates in the current results. Destination distances are straight-line estimates to stored pins. Maps and Places require the existing Google configuration. No missing property coordinates were assigned.
- Owners can supply comma-separated room names in photo order, a floor plan and a genuine equirectangular panorama. The tour loads Pannellum on demand after a 2:1 image check. The host must allow CORS. Aspect ratio alone cannot prove authenticity. No sample tour was invented.
- Insights uses asking prices, user-entered monthly rent and a fixed holding period. Price records begin with the previous listing snapshot when a price or listing type changes. The earlier timestamp indicates when that snapshot was last updated. It does not establish when a seller first set that price. Saved searches produce in-app notifications on matching creates and updates. The synchronous matching scan is intended for a small catalogue.
- Visit /customer for personal activity or /dashboard for owner tools. Admins see platform totals, account suspension, reports and listing visibility controls. Hidden listings remain accessible to their owner and admins. Recharts shows up to eight recent listings. Views count current signed-in recent-history entries, which can decline when users clear history.
- Select Message owner on a listing with a different registered owner. Ownerless demo listings cannot accept chat. Presence indicates an open Messages page. Conversations, direct messages and reports use separate MongoDB collections. The User schema adds blocked account IDs and suspension status. Property adds visibility, media fields and price records.

### Additional authenticated API

| Method and path | Purpose |
|---|---|
| GET /api/overview | Latest 100 managed listings, recent visitors and inquiry counts. Admins also receive platform totals, latest 100 users and open conversation reports. |
| PUT /api/overview/:id | Admin only. Set hidden on a listing, suspended on a non-admin account, or resolve on a conversation report. |
| POST /api/conversations/start/:propertyId | Find or create the buyer and owner conversation. |
| GET /api/conversations | Latest 100 participant threads with unread counts. |
| GET /api/conversations/:id | Latest 50 messages. Use before with the oldest message ID for another page. |
| POST /api/conversations/:id | Send action send, typing, read, block, unblock or report. Include text for send and report. |

The socket carries refresh and typing events. History and writes require a fresh authenticated REST request and a current ownership check. The inbox also refreshes periodically. The trial tests cover real socket delivery, participant restrictions, alerts, price changes, blocking, reporting, moderation, natural-language filters and investment inputs. Live Google services, microphone capture, physical panoramas and polygon interaction on a live map were not verified. The production build and automated suites passed locally.

## Limits and further work

Live Google authentication, Maps, Places and SMTP delivery require operator credentials. Tests use mocks or the fallback UI. Gallery images use URLs or representative photos. Listing names and addresses are public. Phone and email sharing is opt-in. Reviews are unmoderated. The scheduling workflow records requests and status changes without external calendar invitations. Exact time clashes are checked on approval, not overlapping durations. Comparisons and guest history are browser-specific. Older demo records can lack specifications. Future improvements include upload storage, moderation, calendar synchronization, email verification, inbox pagination and additional cross-browser tests.
