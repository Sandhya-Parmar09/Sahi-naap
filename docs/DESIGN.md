# Sahi Naap: design document

How the app works, step by step, for anyone who wants to understand it without opening it.

[Open the app](https://sandhya-parmar09.github.io/Sahi-naap/) · [Project page](../README.md)

> These are real app screens. A drawing replaces the person, and the numbers are examples.

## 1. The idea

A blood pressure monitor always shows a number, even when the person was talking or had their legs
crossed. The doctor cannot tell which numbers to trust.

| The monitor | Sahi Naap |
|---|---|
| Measures the blood pressure | Watches how it was measured |
| Shows a number | Says whether that number was taken correctly, and why |

## 2. One measurement

```mermaid
flowchart TD
  A[Get ready: choose the cuff arm] --> B[Sit in view of the phone]
  B -->|Posture is right| C[Rest: 5 calm minutes]
  C --> D[Reading 1]
  D --> E[Wait 1 minute]
  E --> F[Reading 2]
  F --> G[Type or scan the numbers]
  G --> H[Result, history and doctor's report]
```

The person stays seated and does not touch the phone from the rest until the last reading ends.

### Get ready

<img src="images/home.png" width="250" alt="First screen with an example of a correct and an incorrect reading"> <img src="images/ready.png" width="250" alt="Get ready screen: cuff arm, routine and preparation">

The first screen shows what a finished result looks like. Next, the person chooses which arm wears the
cuff, because that is the arm the app must check.

### Sit correctly

<img src="images/fix.png" width="250" alt="Legs are crossed: the panel turns orange and says Uncross your legs"> <img src="images/rest.png" width="250" alt="Rest timer with all five marks green">

The phone stands two metres away, so the screen shows **one instruction at a time in very large text**.
The voice says the same thing. When something is wrong, the whole panel changes colour.

| Mark | Correct when |
|---|---|
| In view | Face, shoulders and hips are visible |
| Legs | Knees and feet are visible, on their own sides, at a similar height |
| Arm | The wrist of the cuff arm rests between chest and waist |
| Still | Head, shoulders, arms and knees have not travelled far in the last 0.8 seconds |
| Quiet | No talking is heard |

A body part the camera cannot see never counts as correct.

### Rest, then measure

<img src="images/press.png" width="250" alt="Press start on your monitor"> <img src="images/crossed.png" width="250" alt="Crossed legs noticed during reading 2">

**Only calm time counts as rest.** Moving or talking pauses the timer. A disturbance longer than ten
seconds starts the rest again.

During a reading, the first eight seconds are free, so the person can reach the monitor's button.

### Numbers and result

<img src="images/scan.png" width="250" alt="Scanning the monitor's screen"> <img src="images/result.png" width="250" alt="One correct reading, one not correct because legs were crossed">

The scan needs two matching pictures. If it is unsure, it asks the person to try again or type, because
a missing number is safer than a wrong one. Unusual or swapped numbers are questioned.

A reading of 180/120 or higher shows a notice to rest and measure again, and to call 112 if there are
warning signs.

### History and the doctor's report

<img src="images/history.png" width="250" alt="Seven-day average, chart and list"> <img src="images/report.png" width="250" alt="Doctor's report"> <img src="images/report-hindi.png" width="250" alt="The same report in Hindi">

Solid columns are correct readings; dashed ones are not. **Averages use only correct readings,** but
every reading stays visible, so nothing is hidden from the doctor.

## 3. When is a reading correct?

| Rule | Limit in the full routine |
|---|---|
| Rest | Five calm minutes completed |
| Time between readings | One minute |
| Posture, movement, out of view, or an interruption | Up to 3 seconds in total |
| Talking | Up to 1.5 seconds in total |

Every reading that fails lists its reasons.

## 4. How it is built

```mermaid
flowchart LR
  CAM[Camera] --> POSE[Pose model: 33 body points] --> RULES[Posture rules]
  MIC[Microphone] --> TALK[Talking detector]
  RULES --> SESSION[The routine]
  TALK --> SESSION
  SESSION --> RESULT[Correct or not, with reasons]
  SCREEN[Monitor's screen] --> DIGITS[Digit reader] --> RESULT
  RESULT --> SAVED[History on this phone]
```

- **Pose model:** MediaPipe Pose Landmarker, stored with the app so it works offline. Distances are
  compared with the person's own torso, so the rules hold at any distance.
- **Talking detector:** listens for the rise and fall of speech. A steady pump or fan is ignored, and so
  is the app's own voice.
- **Digit reader:** written for the segment-style digits on monitors. Several attempts vote, and unclear
  digits are refused.
- **No server:** the app is a set of static files. History is kept in the browser.

The rules are separate from the screens, and automated tests cover them: crossed legs in four ways,
wrong arm positions, waving, breathing, slow phones, a sleeping screen, pump noise and unclear digits.

## 5. Look and feel

The ruled scale of a mercury blood pressure gauge appears in the logo, the averages, the chart and the
report, so a number is always seen in its place on the scale.

- **Burgundy** for blood pressure itself, **green** for correct, **orange** for needs fixing. Shape and
  words repeat the meaning for people who cannot tell the colours apart.
- **Anek**, a typeface made in India, gives all six languages the same voice.

## 6. What comes next

1. Compare the app's decisions with trained observers.
2. Have fluent speakers review every language.
3. Add reminders and a one-week measuring plan.
