# AdWatch: Load Anomaly Detector — AdBlock Detection based on Network Behavior

A detection system for ad blockers based on real script loading analysis and browser behavior.

---

## About the project

**AdWatch** was originally developed for personal use in a real-world project, aiming to overcome the limitations of traditional AdBlock detection methods.

This repository has been made public for study, adaptation, and improvements by the community.

The goal is not to be a universal plug-and-play solution, but rather a solid foundation that can be adjusted to different environments.

---

## How it works

The system does not rely solely on checking if a specific script was blocked.

It runs multiple tests and analyzes network behavior:

- Tests popular scripts (CDNs, trackers, analytics)
- Detects loading failures (e.g. `ERR_BLOCKED_BY_CLIENT`)
- Evaluates scripts present on the page itself
- Uses a scoring system
- Combines multiple signals before making a decision

---

## Detection logic

Each tested resource has a weight:

| Type     | Weight |
|----------|--------|
| CDN      | 10     |
| Tracker  | 12     |
| Ads      | 18     |

Failures accumulate score.

Detection only happens when the score exceeds a defined threshold.

---

## Example result

```json
{
  "blocked": true,
  "score": 42,
  "fails": [...],
  "ok": [...]
}
```

---

## Installation

### 1. Add the script

```html
<script src="/js/adwatch-anomaly-detector.js"></script>
```

---

### 2. Add the modal container

```html
<div id="antiAdBlock"></div>
```

---

### 3. Configuration (optional)

At the top of the script:

```js
var CONFIG = {
    ENABLE_POPULAR_TESTS: true,
    ENABLE_PAGE_SCAN: true,
    LOOP: true,
    INTERVAL: 20000,
    SCORE_LIMIT: 30
};
```

---

## Features

- Detection based on real network behavior
- Scoring system to reduce false positives
- Compatible with different types of blockers
- Works without backend
- Automatic extraction of page scripts
- Customizable modal
- Continuous execution support (loop)

---

## Important considerations

- Network failures may occur without AdBlock involvement
- Not every error means intentional blocking
- The system uses multiple tests to reduce errors, but cannot eliminate false positives completely
- It is recommended to always inform the user before blocking access

---

## Limitations

- Dependent on browser behavior
- May vary between extensions and blocker versions
- Can be affected by unstable connections or DNS issues

---

## Objective

To create a more realistic detection approach based on execution behavior rather than static block lists.

---

## Notice

This project was developed for a specific real-world use case.

Although it is public:

- It is not designed as a universal plug-and-play solution
- It may require adjustments depending on the website
- Use at your own risk and adapt as needed

---

## Contribution

Contributions are welcome.

Feel free to open issues or submit pull requests with improvements.

---

## License

MIT License
