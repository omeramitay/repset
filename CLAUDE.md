# RepSet notes

Omer's gym workout app, used on an iPhone: https://omeramitay.github.io/repset/

This repository is public, so keep private links and details out of it.

## How to work

- Show Omer changes before they go live. Merging to `main` publishes the site.
- Say how a change was tested. A browser test is not a test on a real iPhone.
- When changing the app's files, raise `VERSION` in `sw.js`, and add any new file to `SHELL` there so it works offline.
- `index.html` has a Content Security Policy. Anything loaded from a new outside address must be allowed there.

## Workouts

- Workouts come from the Google Sheet "RepSet Training Plan" in Omer's Google Drive.
- The app reads the sheet's published copy (`DEFAULT_LINK` in `app.js`), which can take a few minutes to update.
- For an exercise with two options, write the weight like this: `Dumbbell 26 / Machine 65`.
- Changes made in the app stay on that phone and override the sheet. "Reset to sheet" on an exercise undoes them.

## Design

- The current look is "Plates": weight on a red plate, black rest screen with a blue ring, white "Up next" box. Colours are red, blue, green and purple.
- Exercises can be reordered during a workout (list icon at the top right, then the arrows). The normal order returns next workout.
- The branch `before-plates-look` is the restore point: the old look, with reordering. Don't delete it.
