# Architecture

The [README](../README.md#how-it-works) has the overview and the folder list. This page covers the parts, the data that moves between them, and the reasons behind the main choices.

## The parts

| Part | Files | Job |
| --- | --- | --- |
| World | `src/world.m` | The shared types: people, places, time slots, clues and the case |
| Cast and campus | `src/cast_campus.m` | Reads and checks the data files, knows walking distances |
| Templates | `src/scenario_loader.m` | Reads and checks the eight crimes |
| Generator | `src/generator.m` | Builds a hidden truth, then picks clues from it |
| Solver | `src/deduce.m` | Works out who could have done it, and proves it |
| Game | `src/game.m`, `src/score.m` | Commands, actions, hints, accusations, points |
| Entry point | `src/caseclosed.m`, `src/visual_data.m` | Terminal, JSON output, saving |
| Interface | `ui/src/` | Campus, evidence board, timeline, verdict, sound |
| Browser host | `ui/src/demo-host.js` | Plays recorded cases when there is no engine |
| Windows host | `visual/` | Runs the engine and shows the interface in a window |

## How a case is made

```mermaid
flowchart TD
  C[Case code] --> S[Seed]
  S --> T[Choose suspects, culprit, witnesses and a time]
  T --> W[Hidden truth: where everyone was, before, during and after]
  W --> K[Pick clues until only the culprit is left]
  K --> N[Add a few true sightings that prove nothing]
  N --> Q{One suspect left?<br>Solvable with the actions given?}
  Q -- yes --> P[Play]
  Q -- no, up to 200 tries --> T
```

Time is cut into slots of 10 minutes. A sighting clears a suspect when the gap between the sighting and the crime is shorter than the walk: 0 slots in the same room, 1 in the same building, 2 between buildings. That one rule (`clue_clears` in `src/deduce.m`) is used to pick clues, to check the case, to give hints and to write the final proof.

The case must also be neither trivial nor impossible. The solver finds the fewest searches that clear everyone innocent, and that number has to be at least 1, 2 or 3 depending on the difficulty, and no more than the actions the player gets.

`--self-test` repeats these checks on 3,000 cases, 1,000 for each difficulty. It also checks that removing any needed clue would leave a second suspect, and that every clue agrees with the hidden truth.

## How data moves

```mermaid
sequenceDiagram
  participant Page as Interface
  participant Host as Host (Windows app or browser)
  participant Engine as Mercury engine
  Page->>Host: open a case
  Host->>Engine: start with the case code
  Engine-->>Host: snapshot (JSON line)
  Host-->>Page: state
  Page->>Host: "go cs_labs"
  Host->>Engine: go cs_labs
  Engine-->>Host: events, then a snapshot
  Host-->>Page: events and state
```

The engine reads one command per line and answers with one JSON object per line: events such as `clue` or `wrong`, then a `snapshot` of everything the player may see. The culprit and the true timeline enter the snapshot only when the case has ended.

In the browser there is no engine. `ui/tools/record-cases.mjs` asks the real engine for every clue, hint, wrong accusation and ending of 69 cases, and stores the answers in `ui/src/cases.json`. The browser host looks them up and keeps the count of actions and points.

## Why it is built this way

**A logic language for the rules.** The question "who fits every clue?" is a search over facts, which is what Mercury is made for. `fits` can check one suspect or list all of them, from one definition.

**The compiler guards the key rule.** Doctors can never be guilty. `suspect` is an abstract type, and `make_suspect` in `src/world.m` is the only way to create one and fails for a doctor. No other module can break the rule by accident.

**The interface decides nothing.** It sends commands and draws the state it gets back. The same page runs in the Windows app and in the browser.

**Recorded cases in the browser.** The Mercury engine is a native program. Recording it means the page is a set of plain files, with no server to run or secure. The cost is a fixed number of cases, and a small copy of the turn and score rules in JavaScript. `ui/tests/demo-matches-engine.mjs` guards that copy: it plays the same random moves through both and requires identical replies.

**Codes instead of stored cases.** A case is rebuilt from a 30-bit seed, written with [Crockford's base 32](https://www.crockford.com/base32.html), which leaves out letters that look like digits. A saved game is only the code and the list of moves, which the engine plays again.

**A still picture as a fallback.** If WebGL is missing, the room list does the same job as the 3D campus. GitHub's test machines have no graphics card, so this path is tested on every push.

## Security

- The page's content policy allows scripts, styles, fonts and pictures only from its own files, and blocks all network connections.
- Text reaches the page through `textContent` and DOM nodes, never as HTML.
- The Windows app accepts messages only from its own local page, and checks each command against a fixed pattern before the engine sees it.
- Three.js is the only library shipped with the page. Versions are locked, and `npm audit` runs on every push.
- GitHub Actions run with read-only permissions, and each action is pinned to a full commit ID.

To report a problem, see [SECURITY.md](../SECURITY.md).

## Tools

[Mercury](https://mercurylang.org/documentation/documentation.html), [three.js](https://threejs.org/docs/), [esbuild](https://esbuild.github.io), [Playwright](https://playwright.dev), [WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/), [.NET 8](https://dotnet.microsoft.com/en-us/download/dotnet/8.0).
