# OV Roads — design system

**Brief:** someone standing at their car in the dark at 6 a.m., gloves on, wants one answer: _is the canyon open?_ Calm, glanceable, large. Status colours are the only loud thing on screen.

## Type

| Role                                          | Family                                  | Why                                                                                                           |
| --------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| UI, headings, wordmark                        | **Inter Tight** (variable, self-hosted) | Compact geometric grotesk. Tight default spacing lets big status words fit on a phone line without shrinking. |
| Data (times, mileposts, temps, route numbers) | **Geist Mono** (variable, self-hosted)  | Tabular figures that don't jitter when "3 min ago" becomes "4 min ago"; reads as "measured", not "written".   |

Fonts are bundled (no Google Fonts request) for privacy and offline use.

Scale (px / line-height): `13/18` caption · `15/22` body · `17/24` body-lg · `20/26` title · `24/30` heading · `32/36` display · `44/48` hero. Weights: 450 body, 600 titles, 700–800 status words and the `OV` of the wordmark. Tracking: −0.02em for ≥ 20 px, 0 below.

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
