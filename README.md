# Living World 2.0 · Willowbrook

**[Run the live browser Autopilot experiment lab](https://haseeb0033.github.io/living-world/autopilot/)** — run a fresh isolated, deterministic simulation in browser WebAssembly; select policy, seed and horizon, then inspect daily results. No user credentials, model calls or shared server. Requires internet for initial public pinned engine/runtime downloads. The original full 3D town, persistence and optional model modes still require local setup. Browser tests matched the native control seed 1 (8 residents remaining, day 18) and combined seed 1 (20 remaining, day 21). No population forecasts or real-world validation implied.

**Can twenty neighbors survive a food crisis?** Watch a 3D town trade, get sick, lose jobs and organize relief. Replay the same shocks with different rules and compare survival, hunger and wealth. Run entirely offline after setup, or connect DeepSeek, xAI Grok or Groq.

[Quick start](#quick-start) · [Experiment guide](#experiment-lab) · [Model setup](#optional-llm-brain) · [Research and sound](#ai-research-and-town-sound)

![Willowbrook from above with the live resident feed](docs/images/willowbrook.jpg)

## Quick start

Install **Git**, **Node.js 24** with npm and **Python 3.12** with pip and venv. First setup needs internet. Blender is optional. Clone the project or extract the source ZIP.

```sh
git clone https://github.com/haseeb0033/living-world.git
cd living-world
```

**Windows** — double-click **Start Willowbrook.cmd** or use PowerShell in the project directory.

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python.exe scripts\setup.py
.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd ci
npm.cmd run build
npm.cmd start
```

**Linux and macOS**

```sh
python3.12 -m venv .venv
.venv/bin/python scripts/setup.py
.venv/bin/python -m pip install -r requirements.txt
npm ci
npm run build
npm start
```

Open [Willowbrook](http://localhost:3000/) or the [lightweight map](http://localhost:3000/?view=map). Leave the terminal open. Stop the local server with Ctrl+C. The launcher uses .venv automatically. An existing Python environment can be selected with MOHALLA_PYTHON.

The server embeds the initial town state in the page. The map and controls work while 3D loads. The full view needs WebGL 2. After a graphics error or an 18-second timeout, the map remains interactive and offers a retry. The optional map link skips the 3D download entirely.

## First-run checklist (offline)

After installation, start the server and open the local address above. No API key is needed with **Autopilot** or **Stub**.

| Check | What you should see |
| --- | --- |
| Load the town | Twenty fictional residents, eight residential buildings, a live clock and a resident activity feed. The map is interactive while the 3D scene loads. |
| Inspect a person | Open **Residents → Maya Chen** to see her job, cash, food, rent and recent decisions. |
| Resolve a day | Pause, choose **Autopilot** in Influence, then use **Skip to tomorrow**. The clock advances and the ledger and journal reflect the new day. |
| Replay a small trial | In **Research → Experiments**, choose one seed, one profile and seven days. The completed trial exposes daily outcomes and JSON/CSV exports. |

Use the full 3D view for an immersive walkthrough or the lightweight map for machines without WebGL 2. The screenshots below and above show the real application, not speculative GUI mockups. Resident outcomes are simulated; an individual run is not a prediction about a real community.

## Experiment lab

**Research → Experiments** opens isolated trials alongside the live town. Start with Autopilot, seeds 1, 2, 3 and 21 days. The default batch runs 24 trials. Select multiple brains for experiment G. Compare one policy at a time when testing paid models. For a small smoke test pick one seed, one profile and seven days.

![Experiment results with matched seeds and survival bars](docs/images/experiments.jpg)

| Profile | Treatment | Residents left, seeds 1 / 2 / 3 |
|---|---|---|
| A · No disasters | No scheduled injections | 20 / 20 / 20 |
| Fixed control | Scheduled shocks, fixed prices | 8 / 8 / 9 |
| B · Free market | Reprice below-cost food to 110% of wholesale | 9 / 13 / 13 |
| C · Cooperation | Share packs, cover buyers and pool contributions for loss-making shops | 9 / 12 / 12 |
| D · AI mayor | Rule-based crisis detection, tax, rent holiday and food grants | 9 / 13 / 13 |
| E · Democracy | Residents vote on relief based on need, generosity and cash | 9 / 13 / 13 |
| F · Long memory | Earlier meals, treatment, extra work and up to 21 days of LLM history | 8 / 10 / 8 |
| 2.0 · Combined | B, C and F with majority-approved government relief | 20 / 20 / 19 |

These are **Autopilot observations from three seeds**, counted at collapse or day 21. All three fixed controls collapsed. All three combined towns survived, with zero residents at zero food at the daily observation points. The mayor and democracy reached the same final counts in this sample. Larger samples may differ. Autopilot uses no model memory. The controlled baseline includes the 2.0 safeguards, so it does not reproduce an earlier model conversation.

- **Schedule.** Events follow the day's decisions. Day 3 has an earthquake, day 7 a layoff, day 8 a price shock and infection, day 9 another quake and day 10 another layoff. Day 12 adds seven infections, three layoffs, five wholesale shocks and two quakes. Ineligible targets appear as skipped. Seeds match the schedule and starting world. Actual effects depend on the evolving state. Model outputs can vary.
- **Rules.** Every new profile lets hungry residents use stored food or buy and eat in the same day. A sick pharmacist can pay wholesale to use stock. Follow-ups use deterministic rules after the primary choice. Relief triggers when food sells below cost, the cheapest wholesale pack reaches $6 or at least four residents have one food day or less. A strict majority must approve in voting profiles. Each active day taxes one eighth of balances above $35, waives rent if due and funds shortfalls while reserves last. The mayor and ballots are simulated locally even in model mode.
- **Live mode.** Use Settings → Start new run → Policy. Disasters here are manual through Influence. Older saves retain their original rules. Research → Daily → Community board records needs, food deliveries, paid or failed pledges, votes, grants and automatic actions. Free-text promises alone cannot move money. Model residents in sharing profiles can choose a pack, specify cash gifts or attach a same-day cash pledge to mail.
- **Compare.** Switch metrics, expand individual seeds and inspect days. Hungry resident-days count zero-food living residents after interventions. Short runs have fewer observations. Gini uses living residents' cash. Shared packs count board transfers. Primary action failures are separate from follow-ups. Averages exclude failed runs. Check the sample sizes before comparing partial batches.
- **Export.** JSON includes daily policy records, events and usage. CSV has one row per completed trial day with amounts in cents. The server keeps the latest six batches beside the database. Export older results first. Stopping a batch preserves completed trials. A restart interrupts the running trial.
- **G · Model comparison.** Enter a key and supported model ID for each paid brain in the lab and authorize the displayed ceiling before running. Maximum calls equal 20 × days × seeds × profiles × paid brains. All eight profiles across three seeds for 21 days can cost 10,080 requests per provider. In-flight calls may still be billed after cancellation. Partial failures can use Autopilot. A day without usable choices stops that provider's remaining trials. Keys are passed to the worker in memory.

![Research panel showing the distribution of cash](docs/images/wealth.jpg)

## Optional LLM brain

Open **Influence → LLM brain → Continuous** or the same controls in Settings. Pick DeepSeek, xAI Grok or Groq, enter a chat model ID available on your account and supply your key. Press **Start continuous** once. The first round runs immediately. Every subsequent simulated day each eligible living resident makes one request. Each request includes the fictional resident’s goal, persona, observations, market prices, recent outcomes, incoming mail and a menu of permitted actions. Mohalla validates and resolves the choices. The model may also send a neighbor a message. Read **Journal → Mail** to see messages. Up to ten recent messages from the last three days (up to 21 in F and Combined) are included in a resident’s next prompt. Individual failures use Autopilot. A round with no usable results rolls back and stops.

Choose 1, 5 or 30 minutes per full simulated day at 1×. The first round opens at 8:40 AM, so the first midnight arrives sooner. The server advances the clock with the browser closed while it stays awake. Pause and resume using the clock. **Stop continuous mode** in Influence or Settings ends the session and pauses the clock. In-flight requests can still finish. Local decisions resume when you restart the clock after stopping. The normal day 21 or collapse ending remains in effect.

The session limit counts attempted requests, including failures, not dollars or tokens. The default 400 calls covers 20 more days with 20 living residents. No new round starts if the remaining allowance cannot cover the town. Providers may charge for calls even if a response is invalid. The server holds your entered key in memory for the session. A server restart pauses the session and requires a new start. No accumulated model rounds run after downtime. For a permanent server credential configure the provider variable in .env and restart. Use a private HTTPS preview or localhost. Anyone with access can spend configured server credits. Never commit .env.

**One day** still supports a single selected resident or the entire town. This option pauses after one round.

**Residents → Mind** shows recorded decisions. Model days include the morning snapshot, a public explanation and objective, and changes in cash, food and wellness. The explanation is a generated summary. The original Talk feature remains local. Test the provider adapter without network access using `.venv/bin/python tests/check_brain.py`.

## Try an experiment

1. Pause the clock. Under **Residents**, open Maya Chen. Check her job, cash, food days and weekly rent. **Talk** answers questions about her records with local templates. **Persona** shows the role’s background and traits. **Memories** collects relevant decisions and events.
2. In **Influence**, pick **Autopilot** or **Stub**. The choice applies to the next day. Try **Job loss**, select Maya and apply the change. The other events are a disease outbreak, an earthquake and a jump in wholesale food costs.
3. Use **Skip to tomorrow** to resolve exactly one more day, even while paused. On day 7, compare the **Economy → Ledger** transfers with the totals in **Journal → Days**. Look for requests and gifts under **Economy → Aid**. A resident who loses a job must wait for the engine to rehire them.
4. Use **Settings → Start new run** to compare the same seed with the other decision mode. A new run starts on day 1. The previous database is archived on the server.

**Autopilot** uses Mohalla’s seeded choices. It takes care of low food first. Other choices include eating, buying, giving, requesting aid and skipping. **Stub** uses the repository’s LangGraph workflow and StubLLM. It applies food and affordability rules and considers generosity and open requests. Simple turns may use the graph’s default action. Scripted explanations appear on the decisions that have them. These local policies use a subset of the actions available in the wider research engine.

## Time, persistence and access

The first request starts the town at 8:40 AM on day 1. At 1× a day takes 30 real minutes. The 2× and 5× settings accelerate the clock. Each day’s financial and personal outcomes are resolved together. The map shows illustrative walks, visits and sleep between those updates. Movement cannot trigger a second transaction. Events applied under Influence take effect immediately. Mohalla pauses at its normal ending on day 21 or earlier if the town collapses.

Closing the browser leaves the simulation running while the server is awake. A paused world stays paused. After a shutdown or a sleeping Cloud session the next request catches up elapsed time using the saved speed and decision mode, up to the end of the run. A personal Cloud preview is set to restart when its environment wakes.

The Python worker owns one SQLite world. It stores the clock, seed, mode, agent memory, action history and engine tables in **data/mohalla.sqlite**. Each day and control change is checkpointed. Stub logs stay beside the database. Previous runs are in **data/archive**. The previous JavaScript simulation’s **data/world.json** is left untouched. Save files are excluded from the ZIP. To resume an archived run, stop the server and set MOHALLA_DB in .env to a copy of its SQLite file. Run only one server per database.

This is a private shared world. Everyone with access controls the same simulation. The local server binds to loopback by default. The Cloud preview uses platform access controls.

## Map and backend

- The role keys in **src/town.js** link each portrait to a Mohalla resident. **presentation.js** maps the 22 apartments in two colonies and eight houses onto Willowbrook’s eight residential buildings. Apartment IDs, owners, tenants, condition and rent come from the original property records. The four shop properties are separate. The tea stall has no shop lease.
- Green Basket sells groceries, Morning Brew serves cooked food, Ember Works sells bread and cake, Oak & Co. handles repairs, and St. Willow sells medicine. Bluebird Labs represents the factory. The bank, park and square provide meeting places for several roles.
- **server.js** serves the static build and dashboard. **engine.js** serializes requests to **mohalla/bridge.py** over private pipes. Autopilot calls run_autopilot. Stub calls run_days with RealWorldAdapter, StubLLM and MemoryStore. The bridge reads town_snapshot, open_requests, full_metrics and the actual ledger. All money in the JSON API is in integer cents. External tracing is disabled. No separate FastAPI or MCP service is required.
- The Python dependencies fetched by scripts/setup.py in **mohalla/world**, **contracts**, **agents** and **orchestrator** are from [Mohalla at 9ca52f7](https://github.com/MuhammadAbdulrehman-bit/Mohalla/tree/9ca52f7d7e0ac2ec260b9a33d449d6a14fa53757), the AIDC4023 Agentic AI project at Shifa Tameer-e-Millat University. The adapter is separate from the supplied engine.

## Development and checks

Use Node.js 24 for the test suite. After installing the Python dependencies, run the following.

```sh
npm ci
npm run build
npm test
.venv/bin/python tests/check_brain.py
.venv/bin/python tests/check_lab.py
```

The tests use disposable databases. They verify the role and property mapping, the ledger through payday, Stub memory, event injection, restarts, the overnight clock and the day limit. Browser checks need Chromium and a separate test server. The interaction test changes state and starts a new run.

```sh
MOHALLA_DB=data/browser-test.sqlite PORT=3107 node server.js
# In a second terminal
TEST_ORIGIN=http://127.0.0.1:3107/ node tests/startup.mjs lite normal model noGPU
TEST_ORIGIN=http://127.0.0.1:3107/ node tests/browser.mjs
```

Set CHROMIUM_PATH if Chromium is outside /usr/bin/chromium. Drag to pan, pinch or scroll to zoom, and right-drag or Shift-drag to orbit in 3D. Space pauses and Esc closes a panel.

## Artwork and credits

The original architecture, streets and fountain come from **assets/town.py** in Blender. The Three.js scene adds trees, water, lighting, people, traffic and camera controls. The original town geometry and illustrated portraits were created for Living World. Surface textures are CC0 from [Poly Haven](https://polyhaven.com/license). See **licenses** for individual credits and frontend dependency licenses.

To regenerate the town after editing the Blender script, back up any hand-edited files first. Run `blender -b -t 4 -P assets/town.py` from this folder. That writes public/town.glb, src/lamps.json and ../Willowbrook.blend. Run `node assets/optimize.mjs` with ImageMagick installed, then `node assets/render-map.mjs` with Chromium and `npm run build`.

## AI Research and town sound

Open **Research** in the bottom bar. Latest follows the running town. Select a past day to inspect decisions and reconstructed end-of-day cash. Daily reports update from the event history without additional model calls. Download individual JSON reports using the arrow in the daily report. The figures cover the current run, which remains accessible after an ending until you reset it.

- **Agents** shows daily observations, decision summaries and outcomes, plus each person's timeline. Goal bars use illustrative, role-specific milestones calculated from the ledger and events. These are observational indicators and do not change what an agent tries to achieve.
- **Network** connects people who sent messages or gave aid through the selected day. Filter by exchange type, select a node and use Listen to hear a message. Node labels are the residents’ initials.
- **Wealth** reconstructs all original resident accounts from transactions. The Gini includes former residents with zero balances, so it may differ from Economy's living-resident metric.
- **Behavior** uses eligible help opportunities to calculate the share with a successful gift and the share without one. The second share cannot prove selfish intent.
- **API** measures successful response token usage when reported by the provider. Rates are editable per model and stored only in this browser. Pricing is an estimate. Earlier requests without token metadata can be assigned an average cost. The provider invoice is authoritative.

Use the speaker button to enable sound. Settings → Town sound controls the weather, ambience, voices, birds, crickets and automatic playback of resident mail. Voices use installed English speech synthesis or an optional local server fallback using FFmpeg with the Flite filter and its slt, awb and rms voices. When using this fallback the spoken line is processed on the town server in a temporary folder. No external speech API is required. Automatic weather follows simulated time and has no economic effects.


## Troubleshooting

- Missing world or agents module — run scripts/setup.py with the virtual environment Python. It fetches the pinned upstream Git revision. Check Git and GitHub access. Rerunning setup replaces local edits inside those dependency directories.
- Blank page or outdated assets — run npm ci and npm run build, restart the server and refresh the browser. Use the lightweight map for machines without WebGL 2.
- Port busy — copy .env.example to .env and change PORT. Keep the server private. There is no built-in user authentication.
- No usable model decisions — check the provider, exact chat model ID, credits and rate limits. Try a single resident first. Model access and pricing depend on your provider.
