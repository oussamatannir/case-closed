# Case Closed

A detective game set on a rainy campus. Something happened at Ravenhall University, and exactly one suspect had the time to do it. Search rooms, question people, check every alibi against a walking map, then make your accusation.

Every case is generated, and every case is proved to have one answer before you see it. The generator, solver and scoring are written in [Mercury](https://mercurylang.org), a logic programming language. The interface is JavaScript with a 3D campus in three.js.

![The campus at night, with rooms to search and suspects to question](docs/campus.jpg)

| Evidence board | Verdict |
| --- | --- |
| ![Suspect photos joined by red string to a plan of the campus](docs/evidence-board.jpg) | ![The verdict: proof and the true timeline](docs/verdict.jpg) |

## How it plays

- Eight crimes at three difficulties, from a leaked final to a vanishing projector.
- Each search or question costs one action, so you choose where to look.
- A sighting clears a suspect only if they could not have walked to the crime in time: 10 minutes inside a building, 20 minutes between buildings.
- The evidence board pins every sighting to a plan of the campus with red string, and a timeline shows who was where.
- Wrong accusations and hints cost points. Your detective record keeps your ranks and streak.
- Any case can be replayed from its code, such as `CC-M-000100`.
- The score and every sound effect are synthesised in the browser. There are no audio files.

## Run it

### In a browser

Needs [Node.js](https://nodejs.org) 22 or newer.

```sh
cd ui
npm ci
npm run build
```

Then open `demo/index.html`. The browser version holds 69 cases recorded from the Mercury engine.

### In a terminal, with unlimited cases

On Ubuntu 24.04, or WSL with it:

```sh
bash setup-wsl.sh      # installs the Mercury 22.01.8 compiler
bash run.sh            # builds the engine and starts a case
bash run.sh --level hard
bash run.sh --code CC-M-000100
```

Type `help` in the game for its commands.

### As a Windows app

See [visual/README.md](visual/README.md).

## How it works

```mermaid
flowchart LR
  subgraph Mercury engine
    G[generator] --> D[deduce: one answer?]
    D -- no --> G
    D -- yes --> P[game and score]
  end
  P -- JSON lines --> W[Windows app, C# and WebView2]
  P -- recorded cases --> R[browser demo host]
  W --> U[Interface: campus, board, verdict]
  R --> U
```

| Folder | What is in it |
| --- | --- |
| `src/` | The Mercury engine: world, generator, solver, scoring, terminal game |
| `data/`, `scenarios/` | The fictional cast, the campus and the eight case templates |
| `ui/` | The interface, the browser demo and their tests |
| `visual/` | The Windows app that hosts the interface |
| `tests/` | Full terminal playthroughs |

The interface never decides a rule. It sends commands and draws the state it gets back, so the same page runs on the live engine and on recorded cases.

## Tests

```sh
bash tests/run_all.sh                 # scenarios, 3,000 generated cases, playthroughs
cd ui && npm test                     # plays the browser version on desktop and phone sizes
CASE_ENGINE=../bin/caseclosed npm run test:engine
```

The last one plays the same random moves through the Mercury engine and the browser version and requires every reply to match: 3,519 moves across 69 cases.

## Limits

- The browser version replays recorded cases. Unlimited cases need the Mercury engine.
- One investigation can be saved at a time.
- The 3D view needs a graphics card. Without one, you get a still picture and choose rooms from a list.

## Credits

This began as a four-person university project for a programming languages course. I am [Oussama Tannir](https://github.com/oussamatannir). My part of the original engine was the world module (`src/world.m`): the people, places, times and walking distances the other modules reason about. The 2026 interface, browser version and their tests came later.

All people and places in the game are fictional. Third-party work is listed in [ui/THIRD-PARTY-NOTICES.txt](ui/THIRD-PARTY-NOTICES.txt) and [licenses/](licenses/).

There is no open-source licence yet. You are welcome to read the code, but please ask before reusing it.
