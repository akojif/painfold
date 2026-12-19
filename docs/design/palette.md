# The palette

The colour tokens of the site, one row per role, light and dark. This table
is the source the token tests check the stylesheet against
(`tests/unit/design-tokens.test.ts`, `tests/e2e/design-tokens.spec.ts`): a
colour changes here and in `app/assets/css/main.css` together, in one pull
request, with the reason in the changelog. The values of 2026-12-19 come from
Francis's website design ("Painfold website — final design") and follow it
exactly: the page colours, the one brand green #0D8254, the jobs blue, the pains
orange, the gains green (the brand green in dark), the found mark's orange and
the link colour; the accent greens are the ones that read as text on the page
(see design.md, "Colour"). The roles are explained in design.md.

| Role | Light | Dark |
| --- | --- | --- |
| canvas | #F4F6F8 | #0B0D10 |
| surface | #FFFFFF | #111419 |
| tint | #E9EDF1 | #181D24 |
| raised | #FFFFFF | #161B22 |
| raised-line | #C2C9D1 | #2E3640 |
| line | #E3E7EC | #1E232A |
| line-strong | #6E7A86 | #6F7D90 |
| fg | #0B0D10 | #ECEEF0 |
| fg-muted | #4A525C | #A9B1BA |
| accent | #14794F | #34C184 |
| on-accent | #FFFFFF | #0B0D10 |
| danger | #B91C1C | #F87171 |
| on-danger | #FFFFFF | #0B0D10 |
| chart-bar | #4A525C | #A9B1BA |
| chart-track | #E3E7EC | #1E232A |
| pending | #FFE3D8 | #372320 |
| pending-line | #D9541E | #FF8A65 |
| on-pending | #0B0D10 | #ECEEF0 |
| token | #0D8254 | #0D8254 |
| on-token | #FFFFFF | #FFFFFF |
| jobs | #1D4ED8 | #8FB8FF |
| pains | #C2410C | #FF8A65 |
| gains | #0C794E | #0D8254 |
| band | #0B0D10 | #F4F6F8 |
| on-band | #ECEEF0 | #0B0D10 |
| band-muted | #A9B1BA | #4A525C |
| band-line | #1E232A | #E3E7EC |
| band-surface | #111419 | #FFFFFF |
| teal-band | #0D8254 | #0D8254 |
| on-teal-band | #FFFFFF | #FFFFFF |
| teal-band-muted | #D6F2E4 | #D6F2E4 |
| hero-light | #E3F3EB | #0F2A1F |
| accent-soft | #CDEFE0 | #CDEFE0 |
| jobs-soft | #D6E2FA | #C9D9FA |
| pains-soft | #F6D3E6 | #F5C7E1 |
| gains-soft | #D5E8C3 | #CFE6B6 |
| on-soft | #0B0D10 | #0B0D10 |
| brand | #0D8254 | #0D8254 |
| on-brand | #FFFFFF | #FFFFFF |
| link | #0C794E | #ECEEF0 |
