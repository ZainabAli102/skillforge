# SkillForge — Behavior Change Engine

AI-powered skills training platform for MENA. Learn → Commit → Simulate → Evidence → Repeat.

## What's in this prototype

- **Authentication** (Supabase Auth, email + password)
- **Dashboard** with 3 tracks: Sales, Customer Service, Executive Assistant
- **Module browsing** with all 57 modules from your blueprint
- **Intention lock** form (Gollwitzer if-then commitment)
- **Live AI simulations** (multi-turn, in-character, MENA-contextualized)
- **Behavioral scoring** with dimension breakdown and coaching
- **Spaced re-test** scheduling (retest queue auto-populated)
- **Progress tracking** across modules

## Setup — do this once

### 1. Import to Replit

- Create a new Repl → Import from GitHub, or upload this folder as a zip
- Replit should auto-detect Next.js and install dependencies

### 2. Add three secrets

In Replit: click **Tools → Secrets** (or the lock icon in the sidebar). Add:

| Key | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL (e.g. `https://xxxxx.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anon key (from Settings → API) |
| `ANTHROPIC_API_KEY` | Your Anthropic API key (from console.anthropic.com) |

**Important:** If you previously shared your anon key publicly, regenerate it in Supabase (Settings → API → roll the anon key) before continuing.

### 3. Run it

In the shell:

```bash
npm install
npm run dev
```

Or click the green **Run** button in Replit. The app will start on port 3000.

---

## How to test the core flow

1. **Sign up** with any email (email confirmation is off while prototyping)
2. **Dashboard** → pick the **Sales** track
3. **Pick a module** — only B1, B2, and B3 have skills seeded. Start with **B3: Communication, Listening, and Discovery** (most demonstrable).
4. **Pick a skill** — e.g. "Discovery questioning"
5. **Write your intention lock**:
   - When: `a prospect gives a vague answer`
   - I will: `ask one specific follow-up question before moving on`
6. **Start simulation** — the AI generates a realistic MENA scene and plays a character
7. **Go through 3-5 turns** of conversation
8. **Click "End early and evaluate"** (or let it hit the max turn limit)
9. **See your behavioral coaching report** with dimension scores, evidence, and a spaced retest scheduled

---

## File structure

```
skillforge/
├── pages/
│   ├── index.js              Landing page
│   ├── login.js              Sign in / sign up
│   ├── dashboard.js          Track selector + module list
│   ├── module/[id].js        Module detail + intention lock
│   ├── sim/[sessionId].js    Live simulation chat
│   ├── sim/[sessionId]/evaluation.js   Behavioral scoring report
│   └── api/sim/
│       ├── start.js          Creates session + opener
│       ├── turn.js           Continues conversation
│       └── evaluate.js       Final scoring + retest queue
├── lib/
│   ├── supabaseClient.js     Client-side Supabase
│   ├── supabaseServer.js     Server-side Supabase
│   ├── anthropic.js          Claude API wrapper
│   └── prompts.js            Three prompt templates (opener, turn, evaluation)
├── components/
│   └── AppShell.js           Topbar + layout
├── styles/
│   └── globals.css           Complete design system
├── package.json
├── .replit                   Replit config
├── replit.nix                Replit Nix packages
└── next.config.js
```

---

## The three prompt templates (the heart of the engine)

All in `lib/prompts.js`:

1. **Simulation opener** — Generates the scene, character, and first line. Uses the behavioral anchor from the skill matrix + the user's intention lock to design a scenario that naturally pressures the target behavior.

2. **Simulation turn** — Continues the conversation in character. Adapts based on learner quality. Knows when to introduce complications vs. give second chances.

3. **Behavioral evaluation** — Scores 3-4 behavioral dimensions with specific evidence from the transcript. Identifies the single weakest behavior for spaced retest. Decides retest interval (1-14 days).

---

## Next steps after the prototype works

- **Add more skills** — Only Sales B1-B3 have behavioral skills seeded. Add skills for the rest via SQL inserts (same pattern as the first migration).
- **Add micro-lessons** — Currently modules jump straight to intention lock. Add a `lessons` seed with `content_md` for pre-simulation reading.
- **Add diagnostic assessment** — 15-question placement test using the same simulation engine.
- **Build manager layer** — Weekly digest with coaching prompts for B2B managers.
- **Add Stripe** — For B2C subscriptions.
- **Add admin dashboard** — Behavioral heatmap across a company's team.

---

## Troubleshooting

**"Missing Supabase environment variables"** → Check your Replit Secrets are named exactly as above, with no typos.

**"Module not found" errors in queries** → Verify your Supabase migrations ran successfully. Go to Supabase → Table Editor → check that `modules` has 57 rows and `skills` has 44 rows.

**"Failed to parse AI response"** → Sometimes Claude adds markdown fencing. The parser strips it, but if it fails, check the server logs. Usually a transient issue.

**Slow responses** → Each simulation turn calls Claude API (~2-5 seconds). The evaluation call takes ~5-8 seconds. This is expected.
