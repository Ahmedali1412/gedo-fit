# GEDO FIT

GEDO FIT is a browser-based workout tracking application for managing training programs and recording workout performance.

The application is designed for personal use. It stores workout data in the browser on the current device and does not require an account or a backend service.

## Features

- Create and manage training programs.
- Organize programs into training days and exercises.
- Add custom exercises and configure the number of sets.
- Record weight, repetitions, and timed exercise values.
- Track completed sets and review previous workout entries.
- View training history and program cycle progress.
- Add notes to individual exercises and workout sessions.
- Record body measurements.
- Use the built-in rest timer.
- Reorder exercises and adjust sets during a workout.
- Switch between Arabic and English.
- Choose the application theme and adjust text size.
- Export and restore application data using backup files.

## Getting Started

GEDO FIT is a static web application. No package installation or build process is required.

1. Clone or download this repository.
2. Keep `index.html`, `manifest.json`, and the `icons` directory together.
3. Open `index.html` in a modern browser.

For local development, you can also serve the project directory using any static HTTP server.

To use browser installation features, serve the application from a supported secure context (HTTPS, or localhost during development) and keep the web app manifest and icon files available at their configured paths. Installation support depends on the browser and device.

## Data Storage

Workout data is stored locally in the browser using `localStorage`.

This means:

- Data belongs to the current browser profile on the current device.
- Data is not automatically synchronized between devices.
- Clearing the browser's site data may permanently remove locally stored workouts.
- Using a different browser or browser profile will not automatically provide access to the same data.

## Backup and Restore

Use the **History** section to export or restore application data.

- Export a backup regularly, especially before changing devices or clearing browser data.
- Store backup files somewhere separate from the device running the application.
- Restoring a backup replaces the application's current stored data.
- Only restore backup files from a trusted source.

A backup is intended to preserve the application's locally stored data. It does not synchronize data between devices.

## Technology

- HTML
- CSS
- Vanilla JavaScript
- Browser `localStorage`
- Web App Manifest

The current application runs entirely in the browser. It does not currently include a server-side API, database, user authentication, or coach/client synchronization.

## Project Status

GEDO FIT is under active development. The current version is focused on personal workout tracking and local data management.

Browser behavior and installation capabilities may vary by platform. The application should be tested on the target devices before relying on it for long-term data storage.

## License

No license has been specified yet. All rights are reserved unless a license is added to this repository.
