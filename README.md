# Split the Bill

A phone app (PWA) for splitting a restaurant bill: add who's there, photograph the bill, tap who had what, add a gratuity and see what everyone owes.

People, bills and settings are stored only on the device. Nothing personal, and no API key, is kept in this repo.

## Photo reading

- **On this phone** (default): Tesseract, free and private. The photo never leaves the device.
- **Claude** (optional): more accurate on creased or faded bills. Each person enters their own Anthropic API key in the app, under Bill > Photo reading.

## Files

- `index.html`: page and styles
- `app.js`: screens and the splitting sums
- `reader.js`: turns photos into bill lines
- `sw.js`: offline support. Bump `VERSION`, and `APP` in `app.js`, with each change so phones update
- `vendor/`: Tesseract and the Figtree font, with their licences
- `tests/reader.test.js`: run with `node --test tests/reader.test.js`
