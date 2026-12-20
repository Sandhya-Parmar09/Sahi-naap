# Sahi Naap: design document

This document explains the whole app, step by step, so you can understand it without opening it.

- **Live app:** https://sandhya-parmar09.github.io/Sahi-naap/
- **Source code:** [`index.html`](../index.html)

> **About the pictures:** these are real screens from the app. To protect privacy, the person in
> the camera view is a drawing, and the blood-pressure numbers are examples.

## 1. The idea in one minute

People measure their blood pressure at home, and the monitor always shows a number, even if they
were talking, had their legs crossed, or had not rested. The doctor cannot tell which numbers to
trust.

**Sahi Naap watches how the reading is taken.** The phone stands about two metres away and guides
the person by voice through a rest and two readings. Each reading is marked *passed* or *not
passed*, with the reason.

| The BP monitor | Sahi Naap |
|---|---|
| Measures the blood pressure | Checks how it was measured |
| Shows a number | Shows whether that number was taken correctly |

The app does not measure blood pressure, diagnose, or advise on medicines.

## 2. The session at a glance

```mermaid
flowchart TD
  A[Open the app and choose a language] --> B[Set up: four posture checks]
  B -->|Something is wrong| B
  B -->|All four are correct| C[Rest for 5 minutes]
  C -->|Moved, talked or left the frame| C
  C --> D[Reading 1]
  D --> E[Wait 1 minute]
  E --> F[Reading 2]
  F --> G[Enter or scan both readings]
  G --> H[Doctor summary]
```

The person stays seated from the start of the rest until both readings are finished, without
touching the phone.

## 3. Step by step

### Step 1: Open the app

<img src="images/home.png" width="250" alt="Home screen with four instructions and a Start session button"> <img src="images/home-hindi.png" width="250" alt="The same home screen in Hindi">

The home screen explains what the app does and how to prepare. The language menu at the top changes
the whole screen. English, Hindi, Marathi, Bengali, Tamil and Telugu are available.

### Step 2: Set up

<img src="images/setup-wrong.png" width="250" alt="Set up screen with legs crossed: the legs check is red and the button is off"> <img src="images/setup-ok.png" width="250" alt="Set up screen with correct posture: all four checks are green">

The camera checks four things and a voice explains what to fix:

| Check | What the app looks for |
|---|---|
| In frame | Face, shoulders and hips are visible |
| Legs uncrossed | Both knees and feet are visible, on their own sides, at a similar height |
| Arm at heart level | A wrist is resting between chest and waist height, not in the lap or hanging down |
| Sitting still | The head, shoulders, arms and knees stay steady |

**Left:** the legs are crossed, so the check is red and the button stays off.
**Right:** all four checks are green, and the rest starts by itself after about 1.5 seconds.

A body part that the camera cannot see never counts as correct.

### Step 3: Rest

<img src="images/rest.png" width="250" alt="Rest screen with a countdown timer">

The full routine rests for five minutes. If the person moves, talks or leaves the frame for more
than three seconds, the rest starts again.

### Step 4: Reading 1, wait, reading 2

<img src="images/reading.png" width="250" alt="Reading 1 in progress"> <img src="images/wait.png" width="250" alt="The wait before reading 2">

The voice asks the person to press start on their own monitor. After five seconds to reach the
button, the app checks posture, movement and talking for the rest of the reading. One minute later,
it does the same for the second reading.

### Step 5: Enter the numbers

<img src="images/scan.png" width="250" alt="Scanning the monitor's screen with the camera"> <img src="images/enter.png" width="250" alt="Screen for entering both readings">

The person types the numbers or scans the monitor's screen with the camera. If the scan is unclear,
the app asks them to try again or type the numbers. They should always compare the result with the
monitor.

### Step 6: Doctor summary

<img src="images/summary.png" width="250" alt="Summary with one reading passed and one not passed">

In this example, the first reading passed. The second did not, because the legs were crossed. The
average uses **only the readings that passed**.

## 4. How a reading is judged

```mermaid
flowchart TD
  A[Reading finished] --> B{Was the rest completed?}
  B -->|No| X[Not passed, with the reason]
  B -->|Yes| C{Reading 2: was the wait completed?}
  C -->|No| X
  C -->|Yes, or this is reading 1| D{Posture or movement problems for over 1.5 s?}
  D -->|Yes| X
  D -->|No| E{Talking for over 0.8 s?}
  E -->|Yes| X
  E -->|No| P[Passed]
```

Short slips are allowed, so a small twitch does not spoil a reading.

## 5. How it works

```mermaid
flowchart LR
  CAM[Camera] --> POSE[MediaPipe pose model: 33 body points]
  POSE --> RULES[Posture and stillness rules]
  MIC[Microphone] --> LOUD[Loudness check]
  RULES --> JUDGE[Pass or not passed]
  LOUD --> JUDGE
  MON[Monitor screen] --> SCAN[Digit reader]
  SCAN --> SUM[Doctor summary]
  JUDGE --> SUM
```

| Part | How it works |
|---|---|
| Posture | MediaPipe Pose Landmarker finds 33 body points. Distances are compared with the person's own torso, so the rules work at different distances from the phone |
| Stillness | Compares body positions over the last 0.8 seconds |
| Talking | Measures microphone loudness, ignoring the app's own voice |
| Scanning | A seven-segment digit reader written for this app, with Tesseract.js as a backup |
| Voice | The phone's own text-to-speech. If it has no voice for the chosen language, the voice is in English |

The whole app is one file, with no server or database.

## 6. Privacy

- Camera and microphone data are processed in the browser on the phone.
- The app does not upload video, audio or readings.
- Readings are cleared when the page is closed or refreshed.
- An internet connection is needed to load the app, the pose model and the libraries.

## 7. Design choices

| Choice | Why |
|---|---|
| Voice guidance | The phone is two metres away, where small text is hard to read |
| Starts by itself when the posture is correct | The person does not have to get up and touch the phone |
| Reasons shown for each failed reading | The person learns what to fix, and the doctor sees why |
| Only passed readings are averaged | A badly taken reading should not affect the average |
| Says "try again" when a scan is unclear | A missing number is safer than a wrong one |

## 8. Current limitations

- This is a prototype. It has not been clinically validated or tested with patients.
- One camera cannot confirm everything. Back support and a cuff on a bare arm are instructions, not
  checks.
- Background noise can be mistaken for talking.
- The translations have not been reviewed by fluent speakers.
- The public version runs in demo mode: 15 seconds of rest, 20-second readings and a 15-second wait.

## 9. What comes next

1. Test it with patients and healthcare workers.
2. Compare its results with trained observers.
3. Have fluent speakers review every language.
4. Save readings on the phone and make the app work offline.
