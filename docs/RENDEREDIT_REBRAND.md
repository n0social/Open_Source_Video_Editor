# RenderEdit Studio rebrand

User-facing product name: **RenderEdit Studio** (window title may use **RenderEdit**).

| Area | Notes |
|------|--------|
| Repo folder | Stays `clipcraft/`; Rust crate / bundle id unchanged for minimal Tauri breakage |
| Project files | Primary extension **`.prj`** (`schema`: `renderedit.prj`); legacy **`.oseproj`** (`clipcraft.oseproj`) still opens |
| Welcome flow | First launch screen: new project or open `.prj` |
| Welcome logo | Inline SVG `clipcraft/src/components/WelcomeLogo.tsx` — downward triangular facet cluster; **welcome screen only** (not TopBar). Title uses **Envato** via `welcome-fonts.css` (optional `public/fonts/envato-title.woff2` from Envato Elements; CDN fallback documented in CSS). |
| Deferred | Save vs export UX — see [`debug/SAVE_EXPORT_FOLLOWUP.md`](./debug/SAVE_EXPORT_FOLLOWUP.md) |

Branch: `cursor/renderedit-welcome-prj-8a33`