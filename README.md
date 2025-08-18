## Model Manager

- **List available**: `GET /api/models/available` (curated JSON)
- **List installed**: `GET /api/models/installed` (Ollama API + DB sync)
- **Install** *(auth required)*: `POST /api/models/install` `{ name }`
  - Triggers `ollama pull <name>` and streams **progress over WS** (`/ws`).
- **Uninstall** *(auth required)*: `DELETE /api/models/:name`
  - Runs `ollama rm <name>` and emits `uninstall:complete` WS event.
- **Select model** *(auth required)*: `POST /api/models/select` `{ name }`
  - Saves on the user; `/api/auth/me` returns `selectedModel`.

### WebSocket messages
- `install:progress` → `{ name, percent?, status, ts }`
- `install:complete` → `{ name, ok, ts }`
- `uninstall:complete` → `{ name, ok, ts }`
- `health` → `{ ollama: boolean, ts }` every 10s

## SSE Generation

- `GET /api/generate?prompt=<text>&action=<explain|debug|comment|optimize>&model=<optional>`
- Uses selected model if `model` is omitted. Streams tokens (`{ type: "token", text }`).

## Notes

- **CLI-first** for install/uninstall. If `ollama` is not on PATH, set `OLLAMA_BIN` in env.
- Update model tags in `server/data/models.json` to match your local registry.
- After schema changes, run `npx prisma migrate dev`.

## Export / GitHub

This repo layout is ready for VS Code and GitHub:

```bash
git init
git add .
git commit -m "feat: model manager, auth, sse streaming"
gh repo create yourname/llm-manager --private --source=. --push
