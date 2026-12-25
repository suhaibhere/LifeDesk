# LifeDesk

A local-first personal administration workspace built with React and Vite.

## Features

- Dashboard with upcoming deadlines, overdue counts and weekly completion charts
- Deadlines with categories, notes, dates, times, reminder lead times and recurrence
- Calendar view, search, filters, completion and one-hour snoozing
- Browser notifications, optional audible chimes and in-app reminders
- Notice import that extracts explicit dates into a reviewable deadline draft
- Document library with local uploads and downloads
- Workspace backup and restore, including documents

## Run locally

Install Node.js 20 or newer, then run these commands from this folder.

```powershell
npm ci
npm run dev
```

Open the URL printed by Vite. Select **Enable browser alerts** and grant permission when prompted. Use **Alarm sound** to enable a chime for the current session.

## Reminder behavior

LifeDesk checks for due reminders every 15 seconds while the page is running. Browser notifications require permission and a supported browser on localhost or HTTPS. Browsers may delay background tabs. Reminders and sounds cannot be guaranteed when the browser or app is closed, the device sleeps, or the operating system suppresses notifications. Missed reminders remain visible in the deadline list.

## Storage

Deadlines are stored in browser localStorage and documents in IndexedDB. Data stays in the current browser profile and does not sync between devices or users. Clearing browser data can erase it. Use Settings → Export backup to download a JSON copy, and Restore backup to merge it into another workspace. Matching IDs are replaced after confirmation. Backups contain the documents you saved.

## Verification

```powershell
npm test
npm run build
npm run preview
```

The tests cover deadline calculations, reminders, recurrence, calendar dates, activity and notice parsing. The app is a local single-user workspace. It has no server or shared accounts.

## Netlify and database

The **Public board** uses a Netlify Function and Netlify Database (PostgreSQL). Published titles, categories and dates are visible to everyone. Do not publish personal information. The personal deadline list, documents and backups remain in the browser. Public events can be copied into the local reminder list.

The Netlify configuration is in `netlify.toml`. The migration is in `netlify/database/migrations/`. Netlify applies migrations during deployment when Netlify Database is available.

For local function and database development, install Netlify CLI 26 or newer and use `netlify dev` from this folder. Netlify Database local development requires its supported local database prerequisites. Plain `npm run dev` runs the personal workspace; the public board requires Netlify Dev or a deployed site.

Official references
- https://docs.netlify.com/build/data-and-storage/netlify-database/getting-started/
- https://docs.netlify.com/build/data-and-storage/netlify-database/migrations/
