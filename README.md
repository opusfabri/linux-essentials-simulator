# Linux Essentials Simulator

A free, offline practice app for the **LPI Linux Essentials (exam 010, objectives v2.0)**.
It runs entirely in the browser: no install, no account, no AI, no server.
Your progress is saved in your browser's `localStorage`.

## Features
- **Mock exams**: 40 questions distributed by the official objective weights, 60 minutes.
- **Practice modes**: by objective, mistake review, unseen questions, quick tests.
- **Terminal drills**: type real commands and exact outputs in a fake console, plus generators of fresh exercises (chmod, cd, globs, cut, head/tail, links, exit codes).
- **Study notes** and a **terminal handbook**, organized by objective.
- **Dashboard** with readiness criteria, accuracy by topic and weak spots.

## How to use
- **Online:** open the GitHub Pages link of this repository.
- **Offline:** download the repository (Code → Download ZIP), extract it and open `index.html` in your browser.

## Content
This repository ships the app with a **small example of each content type**, written from scratch.
More original content will be added topic by topic.

For the full official study material, use the free
[LPI Learning Materials](https://learning.lpi.org/en/learning-materials/learning-materials/).
This project is not affiliated with or endorsed by the Linux Professional Institute.
The exam objectives and weights come from the
[official objectives](https://wiki.lpi.org/wiki/Linux_Essentials_Objectives_V2.0).

### Adding your own content
Each content type is a plain JavaScript file listed in `index.html`. Copy the example, keep the format and add the file to `index.html`:

| Type | Example | Global |
|---|---|---|
| Exam questions | `questions/example.js` | `window.QB` |
| Study notes | `study/example.js` | `window.STUDY` |
| Terminal handbook | `terminal/handbook-example.js` | `window.TSTUDY` |
| Terminal drills | `terminal/drills-example.js` | `window.TDRILL` |

Each file starts with a comment describing its fields.

## License
[MIT](LICENSE)
