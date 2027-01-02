# Frontend Rules — React 19 / Vite / TS

Inherits `/AGENTS.md`.

- **Verify**: `make lint-frontend && make build-frontend` (or `pnpm run lint && pnpm run build` in `frontend/`); 0 errors. Do not run backend checks.
- **Dev**: `make dev-frontend` (or `pnpm run dev`).
- **Types**: Never edit `src/types/db.ts`; put UI models in `src/types/main.ts`.
- **Layout**: `features/` · `components/` · `views/` · `hooks/` · `services/` · `lib/`.
- **Styling**: Use `components/ui/`, Tailwind tokens (`index.css`, `lib/themeStyles.ts`), `dark:` variants. No raw inline styles.
- **IDs**: Interactive elements require `id` (`<feature-scope>-<action>` or `-${item.id}`). Ref: `../docs/systems/ui_element_ids.md`.
- **Enums**: Derive options/types from `Constants.public.Enums` / `Database['public']['Enums']` in `db.ts`; map labels/tooltips in typed records.
- **Logs**: `src/lib/logger.ts` (`frontend-*.jsonl`).
