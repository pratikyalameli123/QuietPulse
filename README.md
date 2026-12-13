# Personal Dashboard

A read-only personal home dashboard that combines my to-do app and gym tracker into one page. It shows today's tasks, focus tasks, this week's gym progress, and a GitHub-style monthly activity heatmap.

Built with plain HTML, CSS and JavaScript. No frameworks, no build step.

## Features

- Today's tasks with progress and overdue count
- Top 3 focus tasks
- Gym summary: workouts this week, last workout, next workout, latest PR
- Tomorrow's plan and latest bodyweight
- Monthly heatmap for Gym, GATE Tasks, GATE Tests and SDE & DSA (greener = more activity)
- Light and dark theme
- Works offline with the last fetched data

## Important: use only one account

The to-do app, the gym app and this dashboard must all sign in with the **same Supabase account** (same email and password).

Data is saved to your account's own rows, so signing in with a different account on any of them will show empty or mismatched data.

## Setup

1. Make sure sync is turned on and signed in (with the same account) in both apps:
   - [ChromeExt-Todoist](https://github.com/pratikyalameli123/ChromeExt-Todoist)
   - [PersonalGymWebsite](https://github.com/pratikyalameli123/PersonalGymWebsite)
2. Press **Sync now** in each app so your latest data is saved to the cloud.
3. Open the dashboard and sign in with the same account.

## Run locally

Open `index.html` in your browser, or serve the folder with any static server.

To preview with sample data and no login, open `index.html?demo`.

## Host it (GitHub Pages)

1. Go to **Settings → Pages**.
2. Choose the `main` branch and the root folder.
3. Open the link GitHub gives you.

## How it works

- The dashboard only **reads** data. It never changes your tasks or workouts.
- It reads the `user_todos` and `user_gym` tables from Supabase.
- It refreshes when you open it, when you return to the tab, every 5 minutes, and when you press the refresh button.
- The dashboard is only as fresh as the last sync from each app.

## Customize

The keyword lists that sort tasks into GATE and SDE & DSA, and the heatmap shade levels, are in one config object at the top of `app.js`.

## Data and privacy

Your data stays in your own Supabase account. The dashboard stores only your sign-in session and a cached copy of your data in your browser.
