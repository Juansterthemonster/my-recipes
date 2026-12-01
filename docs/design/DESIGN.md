# Mi Sazón — Design rules (running list)

Short, binding rules that apply across the app. Colours, type and tokens live in `STYLEGUIDE_v2.md` / `src/index.css`.
When the user gives a styling rule, add it here so it never has to be repeated.

## CTAs on images

Any button or label that sits on top of a photo (heart, "Use as cover", "Cover", remove ×, photo counts, time pill) uses the
same frosted-glass look. **No star/emoji icons, no solid colour fills, no per-screen variations.**

- Fill `rgba(0,0,0,0.24)` + `backdrop-filter: blur(12px)` (also `-webkit-`), no border, white text/icon.
- Hover: fill `rgba(0,0,0,0.42)`, transition 150ms.
- **Text buttons = pills:** `--r-full` radius, padding `9px 14px` (`8px 12px` on small tiles), `0.78rem` / weight 500, Plus Jakarta Sans.
- **Icon-only buttons = round:** 32px circle (or `blurBtn` 8px-radius square on the detail hero), white icon. Keep a 40px+ tap area on touch.
- Place 6–12px in from the image edge (bottom-left for the main action, top-right for remove/like).
- Use the shared styles from `src/utils/glass.js` — `ON_IMAGE_PILL`, `ON_IMAGE_ROUND`, `onImageHover` — instead of re-writing them.
  (Detail.jsx's `blurBtn` and Browse.jsx's `blurBtn`/`PrepTimePill onPhoto` are the same look.)
- Reference: the "Use as cover" pill in Detail.jsx.

## Buttons are never disabled

Primary actions (Preview, Add, Save, Submit…) always stay enabled and tappable. If the action can't proceed, run it anyway and
show a short, specific message next to the button (red `#B3261E`, `role="alert"`, 0.8rem) that says what to do next — e.g.
"Paste something first, then tap Preview." Clear the message as soon as the user edits the field. While a request is in flight
keep the button enabled-looking (dim to ~70%, show the spinner label) and ignore repeat taps in the handler instead of using `disabled`.
iOS: don't use `.disabled(...)` on primary buttons; validate in the action and show an inline error `Text` (see paste sheets).
