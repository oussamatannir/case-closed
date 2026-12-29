# How-to recipes

Commands start in the `case-closed` folder unless a recipe says otherwise.

- [Play in a browser](#play-in-a-browser)
- [Play in a terminal](#play-in-a-terminal)
- [Build the Windows app](#build-the-windows-app)
- [Run the tests](#run-the-tests)
- [Replay or share a case](#replay-or-share-a-case)
- [Add a case template](#add-a-case-template)
- [Change the cast or the campus](#change-the-cast-or-the-campus)
- [Record the browser cases again](#record-the-browser-cases-again)
- [Clear your saved data](#clear-your-saved-data)
- [Fix common problems](#fix-common-problems)

## Play in a browser

Needs [Node.js](https://nodejs.org) 22 or newer.

```sh
cd ui
npm ci
npm run build
```

Open `demo/index.html`. You can double-click it: the page needs no server and makes no network requests. After changing anything in `ui/src/`, run `npm run build` again.

## Play in a terminal

Needs Ubuntu 24.04 on x86-64, or [WSL](https://learn.microsoft.com/en-us/windows/wsl/install) with it.

```sh
bash setup-wsl.sh
bash run.sh
```

`setup-wsl.sh` downloads the Mercury 22.01.8 packages from `dl.mercurylang.org`, checks their SHA-256 sums against that site's package list, and installs them with `build-essential`. It asks for your password because it installs system packages, and most of its time goes on downloading them. The first `run.sh` builds the engine. Later runs start at once.

| Command | What it does |
| --- | --- |
| `bash run.sh --level hard` | Starts an easy, medium or hard case |
| `bash run.sh --scenario the_snitch` | Starts a chosen crime. IDs are the first column of `scenarios/templates.txt` |
| `bash run.sh --code CC-M-000100` | Replays a case |
| `bash run.sh --help` | Lists every option |

Inside the game:

| Type | To |
| --- | --- |
| `look` | See the case, the suspects and the witnesses |
| `map` | List the places and their IDs |
| `go cs_labs`, `ask p40` | Search a place or question a person. Each costs one action |
| `notebook`, `timeline` | Read your clues, in the order you found them or by time |
| `hint` | Get one step of the proof |
| `accuse p84` | Accuse someone, then answer `yes` or `no` |
| `code` | See the case code |
| `save`, `load`, `quit` | Keep, restore or leave the investigation |

## Build the Windows app

See [visual/README.md](../visual/README.md). It needs a Mercury compiler that targets Windows, which the Ubuntu packages do not include.

## Run the tests

| Test | Command | Needs |
| --- | --- | --- |
| Engine: templates, 3,000 generated cases, playthroughs | `bash tests/run_all.sh` | Mercury, Python 3 |
| Browser version, played at desktop and phone sizes | `cd ui && npm test` | The built page and Microsoft Edge |
| Browser version against the engine | `cd ui && npm run test:engine` | The built engine, on Linux or WSL |

To use Chrome instead of Edge, set `BROWSER_CHANNEL=chrome`. To test the version without 3D, set `NO_GPU=1`. To run one part, or keep the screenshots:

```sh
cd ui
node tests/play.mjs phone                  # desktop, phone or scenarios
node tests/play.mjs desktop my-screenshots
```

## Replay or share a case

Every case has a code, shown in the top bar and by `code` in the terminal. `CC-M-000100` is medium (`E`, `M` or `H`) with the number `000100`. The engine rebuilds the same case from the code, so any valid code works there. The browser version knows only its 69 recorded codes.

## Add a case template

Add one line to `scenarios/templates.txt`. The first line of that file names the 13 columns, separated by `|`. The engine checks each template:

- the crime window is at least 40 minutes long;
- suspects are students or graduate assistants, never doctors;
- the records it uses can exist in those places. A cafeteria has receipts, not key logs;
- at least three stops, besides the crime scene, can hold a record.

Then check it:

```sh
bash run.sh --check-scenarios
```

The browser version shows the new case only after you [record its cases again](#record-the-browser-cases-again).

## Change the cast or the campus

People are in `data/cast.txt` and rooms in `data/campus.txt`. Please keep the names fictional. A new room also needs a position in the 3D scene (`PLAN` in `ui/src/campus.js`).

Changing either file can change which case a code gives, so record the browser cases again afterwards.

## Record the browser cases again

On Linux or WSL, with the engine built:

```sh
cd ui
npm ci
node tools/record-cases.mjs
npm run build
npm run test:engine
```

## Clear your saved data

| Version | Where it is |
| --- | --- |
| Browser | The browser's site data for the page |
| Terminal | `caseclosed.save` in the project folder |
| Windows app | `%LOCALAPPDATA%\CaseClosed\EvidenceRoom` |

## Fix common problems

**`npm ci` warns about install scripts.** Recent npm versions do not run them without your approval. The build works without them.

**`npm test` says the browser is not found.** The tests use an installed Microsoft Edge. Set `BROWSER_CHANNEL=chrome` to use Chrome.

**`npm test` cannot open the page.** Run `npm run build` first.

**There is no 3D campus, only a picture.** The browser has no WebGL. Turn on hardware acceleration in its settings, or play on: every room is in the **Rooms** list.

**There is no sound.** Browsers allow sound only after a click or a key press. Then check **Sound** in the top bar.

**"That code is not in the browser demo."** Only the 69 recorded cases can be replayed there. Use the terminal version for any other code.

**"This installer targets Ubuntu 24.04 x86-64."** On another system, install Mercury 22.01 yourself from [mercurylang.org](https://mercurylang.org), then run `bash run.sh`.

**`Play Case Closed.cmd` cannot find Ubuntu.** It expects a WSL distribution named exactly `Ubuntu`. Run `wsl -l` to see yours, then open it and use `bash run.sh`.
