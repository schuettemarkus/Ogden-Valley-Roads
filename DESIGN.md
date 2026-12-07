# OV Roads — design system

**Brief:** someone standing at their car in the dark at 6 a.m., gloves on, wants one answer: _is the canyon open?_ Calm, glanceable, large. Status colours are the only loud thing on screen.

## Type

One family: **Inter Tight** (variable, self-hosted), tabular figures (`.nums`) wherever numbers change. No monospace — it read as "developer tool", not "trail-head sign". Sentence-case section titles; no tiny all-caps eyebrows.

Scale (px / line-height): `13/18` caption · `15/21` body · `17/24` body-lg · `19–22` section · `26` resort title · `34/38` page title. Weights: 450 body, 600–700 titles, 800 page titles and big numbers.

## Direction (Dec 2026 revision)

iPhone-style chrome + an editorial, image-first feel:

- **Alpine band** — a glacier-blue gradient header (`--band`) with white contour lines carries the page title, the plain-language summary and your location. Brand colour only; never a status.
- **Liquid glass** — sticky header and a floating capsule tab bar (`.glass`: translucent, blurred).
- **Image-led cards** — starred roads become big cards with the road's live UDOT camera behind the status.
- **Grouped lists** — one rounded container per list, coloured status rail + tinted icon tile per row.
- **Explainable statuses** — every status label opens a card: what it means, why this road has it, sources and times.

## Spacing & shape

4 px base: `4 8 12 16 20 24 32 40 56`. Page gutter 16 px (mobile) / 32 px (desktop). Card padding 20 px. Radius: 16 cards, 24 sheets, full pills. Minimum tap target **48 × 48 px** (gloves), 56 px for primary nav.

## Colour

Tokens live in `src/app.css` (`--bg`, `--surface`, `--text`, …) with a dark set under `prefers-color-scheme: dark` and an explicit `data-theme` override. Dark is first-class: most use is before sunrise.

**Brand** — glacier blue `#2F6FED` (light) / `#7DB2FF` (dark). Used for the `OV` of the wordmark, links and focus rings only. **Never** for a status.

**Status** — reserved hues; each status is always icon + word + colour (WCAG 1.4.1). Text colours meet 4.5:1 on their tinted pill in both themes.

| Status                     | Hue            | Icon              | Line pattern on the map     |
| -------------------------- | -------------- | ----------------- | --------------------------- |
| CLOSED                     | red            | no-entry          | solid, thick, with end bars |
| RESTRICTED                 | crimson-violet | snowflake + chain | dash-dot                    |
| DELAYS                     | orange         | clock             | long dash                   |
| CAUTION                    | amber          | warning triangle  | short dash                  |
| OPEN                       | green          | check             | solid                       |
| UNKNOWN ("No UDOT report") | grey           | question mark     | dotted                      |

## Texture & identity

A faint topographic contour texture sits behind the header only (≤ 6 % opacity). Wordmark: `OVRoads`, one word, Inter Tight, −0.02em — `OV` 800 in brand blue, `Roads` 600 in text colour. App icon: rounded glacier-blue tile, white `OV` monogram, one ridge line.

## Motion

150–200 ms ease-out for state changes; no motion that carries meaning. `prefers-reduced-motion` disables transitions and the skeleton shimmer.

## Truth rules in the UI

- Every value shows (on tap/expand) its source and the source's own timestamp.
- Missing data reads **"No UDOT report"**, never a guess.
- Snapshot older than 30 min: statuses go grey with "Data unavailable — check udottraffic.utah.gov".
