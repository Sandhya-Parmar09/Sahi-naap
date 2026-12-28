# Sahi Naap

**Home blood pressure readings your doctor can use.**
[Open the app](https://sandhya-parmar09.github.io/Sahi-naap/) · [Design document](docs/DESIGN.md)

<img src="docs/images/crossed.png" width="230" alt="The app notices crossed legs during a reading"> <img src="docs/images/result.png" width="230" alt="Result: one reading correct, one not correct, with the reason"> <img src="docs/images/history.png" width="230" alt="Seven-day average and history"> <img src="docs/images/report-hindi.png" width="230" alt="Doctor's report in Hindi">

*Real app screens, with a drawing in place of a person and example numbers.*

## The problem

Doctors use home readings to diagnose and manage high blood pressure. But talking, crossed legs, a
low arm or skipping the rest can all push the number up, and the monitor cannot tell. In a 2024
study in Ludhiana, 90.7% of 236 patients who measured at home skipped the five-minute rest, and only
3% averaged two readings (Indian Heart Journal 2024;76(6):398–404).

"Sahi naap" means "correct measurement" in Hindi. The app watches **how** a reading is taken with the
person's own monitor, and says which readings were taken correctly.

## What it does

- **Guides the whole routine by voice:** posture, five minutes of rest, and two readings a minute apart.
- **Checks with the camera and microphone:** legs, the arm wearing the cuff, movement and talking.
- **Explains every problem,** in large text that can be read from two metres away.
- **Scans the monitor's screen,** or lets you type the numbers.
- **Keeps a history** for each family member, and averages only the correct readings.
- **Makes a report for the doctor** to print, save as PDF, share or open as a spreadsheet.
- **Works offline** after the first measurement, and can be added to the home screen.
- **Speaks six languages:** English, Hindi, Marathi, Bengali, Tamil and Telugu.

A **practice** mode with short timers teaches the steps without a monitor and saves nothing.

## Privacy

Video and sound are processed in the browser and never leave the phone. There is no server, account or
tracking. Measurements are saved only in that browser, and one button deletes them all.

## Please note

Sahi Naap does not measure blood pressure, diagnose, or replace medical advice. It has not been
clinically validated. One camera cannot see everything: a supported back and a cuff on bare skin are
instructions, not checks. The translations still need review by fluent speakers.

## Run it on your computer

```
npm start        # needs Python 3, then open http://localhost:8000 in Chrome
npm test         # needs Node.js 20 or newer
```

There is nothing to install or build.

## Where things are

| File | What it does |
|---|---|
| `js/checks.js` | Posture and stillness rules |
| `js/talk.js` | Tells talking apart from a steady pump or fan |
| `js/session.js` | The routine, and what makes a reading correct |
| `js/segments.js` | Reads the digits on a monitor's screen |
| `js/store.js` | History, averages and spreadsheet export |
| `js/i18n.js` | All words, in six languages |
| `js/devices.js`, `js/chart.js`, `js/app.js` | Camera and voice, drawings, screens |
| `sw.js` | Offline use |
| `tests/` | Automated tests for the rules |

## Open source used

- [MediaPipe](https://github.com/google-ai-edge/mediapipe) by Google, Apache License 2.0
- [Anek](https://github.com/EkType/Anek) typeface by Ek Type, SIL Open Font License 1.1

Licences are in the `vendor` folder.
