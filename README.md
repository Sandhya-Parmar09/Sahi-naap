# Sahi Naap

**Live demo:** https://sandhya-parmar09.github.io/Sahi-naap/ · **[Design document](docs/DESIGN.md)**

**A camera and voice coach for correct home blood-pressure (BP) measurement.**

"Sahi naap" means "correct measurement" in Hindi.

## The problem

Home BP readings are used to diagnose and manage hypertension, but they are often taken
incorrectly, and the monitor cannot tell. In a 2024 study in Ludhiana, 90.7% of 236
patients who measured at home skipped the five-minute rest, and only 3% averaged two
readings (Indian Heart Journal 2024;76(6):398–404).

## What it does

The user's own monitor measures blood pressure. Sahi Naap checks **how** the reading is
taken and marks each one as *passed* or *not passed*, so a doctor can see which readings
were taken correctly. It does not measure blood pressure, diagnose, or advise on medicines.

1. **Set up:** the camera checks that the person is in frame, legs uncrossed, arm near
   heart level, and sitting still. A voice explains what to fix.
2. **Rest:** a five-minute timer that restarts if the person moves, talks or leaves the
   frame for more than three seconds.
3. **Two readings, one minute apart:** posture, stillness and talking are checked during
   each one.
4. **Enter the numbers:** typed, or scanned from the monitor's screen and then confirmed.
5. **Doctor summary:** each reading with its result and the reason it did not pass, plus
   the average of the passed readings only.

The interface is available in English, Hindi, Marathi, Bengali, Tamil and Telugu.

## Design: the app in pictures

| 1. Set up | 2. Rest | 3. Two readings | 4. Doctor summary |
|---|---|---|---|
| <img src="docs/images/setup-wrong.png" width="200" alt="Legs crossed: the check is red and the button is off"> | <img src="docs/images/rest.png" width="200" alt="Rest timer"> | <img src="docs/images/reading.png" width="200" alt="Reading 1 in progress"> | <img src="docs/images/summary.png" width="200" alt="One reading passed and one not passed"> |
| The camera finds crossed legs, so the app won't continue | Moving or talking starts the rest again | Posture, movement and talking are checked | Each reading passes or fails, with the reason |

These are real app screens, with a drawing in place of a person and example numbers.

**[Read the full design document](docs/DESIGN.md)** for every step, how a reading is judged, and how
the app works.

## How it works

| Part | Technology |
|---|---|
| Posture and stillness | MediaPipe Pose Landmarker (lite), with geometric rules on the body points |
| Talking | Microphone loudness, using the Web Audio API |
| Reading the monitor's screen | A seven-segment digit reader written for this app, with Tesseract.js as a backup |
| Voice guidance | The browser's built-in speech synthesis |

The app is a single `index.html` file with no server or database. Camera frames are
processed in the browser, and the app does not upload video, audio or readings.

## Run locally

```
python3 -m http.server 8000
```

Open `http://localhost:8000` in Chrome and allow the camera and microphone. An internet
connection is needed to load the models and libraries.

`DEMO = true` in `index.html` shortens the timers to 15 seconds of rest, a 20-second
reading and a 15-second wait. Set it to `false` for the full routine.

## Current limitations

- This is a prototype. It has not been clinically validated or tested with patients.
- The posture rules are estimates from a single camera and depend on distance, angle and
  lighting.
- Back support and a cuff on a bare arm are shown as instructions, not checked.
- Talking is judged by loudness, so background noise can affect it.
- Reading digits from a monitor's screen is unreliable on some displays, so the user
  should always confirm the numbers.
- Readings are not saved after the page is closed or refreshed.
- The translations are drafts and have not been reviewed by fluent speakers.

## Related work

UCSF's Coach-BP preprint (2026) scored BP technique from clinic video. We did not find a
released phone app that checks technique at home and attaches the result to each reading.

## Open source credits

- [MediaPipe](https://github.com/google-ai-edge/mediapipe) by Google: pose detection
- [Tesseract.js](https://github.com/naptha/tesseract.js): text recognition
- [Public Sans](https://github.com/uswds/public-sans): typeface
