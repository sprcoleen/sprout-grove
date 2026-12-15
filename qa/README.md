# QA for Grove v2

- **The agent:** `.claude/agents/qa.md`. Ask Claude Code to "run the QA agent".
- **The bug log:** [BUGS.md](BUGS.md).
- **Database tests:** `node qa/db/run.mjs`. They run migration 27 in a throwaway in-memory database and check who can read and change what. They never connect to the real database. The first run downloads the test database engine into `qa/.cache/` (not committed).
