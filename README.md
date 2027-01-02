# May the Core Be With You

A daily bodyweight workout, 10 to 60 minutes a day, as a web app you can install on a phone or laptop.

**Open it:** https://ceiba-fit.github.io/may-the-core/

## What it does

- A planned workout for every day, from 2027, in plans of 1 year, 18 months or 2 years
- A short setup walkthrough the first time you open it, or when you add a person
- A personal plan for each person: start date, level (beginner, intermediate or advanced) and sore joints
- Change level or start a new plan from a chosen date; earlier days stay as they were
- When you start a new plan, you can let it use your results so far (sets done, ratings, sore moves, weigh-ins). It shows what it suggests and why, and you can change it first
- No equipment and no jumping, so it fits in a small space
- Warm-up, circuit and cool-down, with pictures and step-by-step instructions for 271 moves, each with an easier and a harder version
- A follow-along timer with beeps and spoken names, and a box to tick for each set
- A double beep marks halfway on moves where you switch sides or direction
- "No floor exercises" for any day you prefer to stay off the floor: the moves done lying down are swapped for standing or chair ones
- Swap out a move that hurts, and rate a session to adjust the pace
- A weigh-in log (daily or weekly) with a 7-day moving average ("true weight"), a trend line and BMI (you enter your height once)
- English and Spanish, spoken names included
- Step-by-step instructions for setting up syncing, inside the app under Settings
- Settings for each person: 10, 15, 20, 30, 45 or 60 minutes (the two longest are for advanced users), training days, goals, focus areas and an optional PIN

## The year

Each weekday has its own focus, so every area of the body is covered each week. The work time grows in phases, shown here for a beginner. Weeks run Monday to Sunday and are counted from your own start date (1 to 3 January is a short first week). Intermediate begins at the pace of week 8 and advanced at week 32:

| Weeks | Phase | Work per move |
| --- | --- | --- |
| 1 to 7 | Start | 15 seconds |
| 8 to 18 | Build | 20 seconds |
| 19 to 31 | Strengthen | 22 seconds |
| 32 to 44 | Stronger | 25 seconds |
| 45 to the end | Keep going | 25 seconds |

## Install

- **Android:** open the address in Chrome, tap the three-dot menu, then Add to Home screen and Install.
- **Chromebook or computer:** open the address in Chrome, then use the install icon in the address bar.

It is built to work offline after the first visit.

## Your data

What you enter stays in the browser on your own device, unless you turn on syncing. This app has no server and no database. Each person who uses the same device has separate records.

A PIN keeps out a casual look; it does not encrypt anything. Use Settings, then Backup, to save or move your records. Clearing the browser's data erases them. The page loads its fonts from Google Fonts.

## Syncing between your devices (optional)

The app can keep your settings (height included), ticked sets, ratings, no-floor days and weigh-ins the same on your phone and laptop. The copy goes to a hidden app folder in your own Google Drive, and each person signs in with their own Google account. The app asks Google only for that folder, and reads the account's email address to show which one is linked. See the [privacy policy](https://ceiba-fit.github.io/may-the-core/privacy.html).

You need a free Google sign-in ID, made once in the Google Cloud console:

1. Create a project and enable the Google Drive API.
2. Set up the Google Auth Platform with the audience **External**.
3. Create an OAuth client of type **Web application**, with `https://ceiba-fit.github.io` as an authorised JavaScript origin.
4. Under **Audience**, add each person as a test user. Google then asks them to allow access again about once a week.
5. In this app, open **Settings**, paste the client ID, and tap **Connect Google Drive**.

Sign-in lasts about an hour. After that, tap **Sync now** to sign in again. A message under the button shows whether the sync worked.

## Safety

This is general exercise information, not medical advice. Check with a doctor before you start. Stop at once for chest pain or pressure, dizziness, unusual breathlessness, or a racing or irregular heartbeat.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The app |
| `privacy.html` | Privacy policy |
| `upload-079ea28b5513dfdb.js` | The workout plan |
| `upload-fd02e9b13c929ca5.js` | Drawings and exercise details |
| `upload-abe7b054b2fd6480.js` | Offline support |
| `upload-fb6b75c145550304.json` | Install details (web app manifest) |
| `upload-*.png` | App icons |

The files refer to each other by name, so renaming one on its own breaks the app.
