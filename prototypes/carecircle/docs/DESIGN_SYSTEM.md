# CareCircle design system

The application uses warm cream backgrounds, white reading surfaces and pastel action cards. Community green identifies primary actions. Character comes from the editorial welcome photograph, rounded cards and sparing use of DM Serif Display for the greeting. Atkinson Hyperlegible is used for navigation, body text and controls.

| Token | Value | Use |
|---|---|---|
| Community green | `#28634E` | Primary actions, brand, focus context |
| Dark text | `#24332D` | Main reading colour |
| Deep green | `#184333` | Action text on tinted surfaces |
| Mint | `#DDEFE3` | Active navigation and positive statuses |
| Peach | `#FCE8CD` | Companionship |
| Sky | `#DFEBFA` | Requests and arrangements |
| Lavender | `#EAE2F7` | Messaging |
| Cream | `#FFFDF7` | App canvas |
| Red | `#A52B32` | Errors and confirmed destructive actions |

Components live in `frontend/src/components/ui.tsx` and `Layout.tsx`. Use Button and ActionLink for controls, Status for text-labelled request states, Dialog for confirmation and editing, and Switch for immediate binary preferences. Use cards for clearly labelled destinations. Keep interaction copy short and distinguish an open request, an offer, an agreed time and a completed interaction.

Gerald defaults to 20px body copy and 64px primary actions at the standard browser font size. Nikki uses approximately 17px body copy and 50px primary actions. CSS rem tokens follow browser font settings. Desktop uses a sidebar and an update rail. Mobile uses a labelled bottom bar and single-column action cards at phone widths.

The welcome photograph depicts a generated fictional person. Initial avatars represent all contacts. The seeded voice clip uses a synthesised recording of a fictional message.
