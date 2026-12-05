# Accessibility and UX audit

CareCircle targets WCAG 2.2 AA. The evaluation used Chromium and representative fictional data. Five browser scenarios and four API tests cover the core interactions described below. An automated test result applies to the screens and states sampled.

| Check | Result |
|---|---|
| Automated accessibility | axe-core reported zero violations on the seeded Gerald home, Gerald’s settings at 200% text and 320px, Nikki’s desktop dashboard, and the carer offer dialog. A separate 390px scan of Gerald’s messaging, request form, request detail, notifications, care circle and safety pages also returned zero violations. The checks use WCAG 2.0, 2.1 and available 2.2 AA tags. |
| Reflow | Both role dashboards were checked at 320, 375, 390, 430, 768, 1024 and 1440 CSS pixels. Gerald’s settings and request progress and Nikki’s dashboard were also checked at 200% text and 320px. |
| Contrast | Dark text on cream is 13.01:1. White on community green is 7.04:1. Deep green on peach, lavender and sky ranges from 8.85:1 to 9.30:1. Muted text on white is 6.31:1. Error text on its background is 5.90:1. |
| Keyboard | Tested tab to the skip link, activation and focus landing, Escape to dismiss a modal, and focus restoration to the opening control. Native elements provide keyboard interaction for controls. |
| Announcements | Native modal titles, form labels, live status text, text-labelled alerts and request status badges are present. Notification badges expose unread counts. |
| Media | Tested MediaRecorder capture with Chromium’s fake audio input, consent, upload and playback by the other role. Verified denied and unsupported recording states and text send failure with draft retention. |
| Independent preferences | Tested text and contrast changes for Gerald, Nikki’s default preference isolation, reduced motion, availability pause and demo reset. |
| Resilience | Tested recovery after the API becomes unreachable, unauthorised request access, invalid audio input, idempotent submission, simultaneous acceptance, cancellation, rescheduling and SQLite persistence after reopening. |

## UX review and iteration

- Gerald’s primary help action stays visible beside the latest update on desktop. Single-column phone cards keep labels, descriptions and arrows in the same order. The role switcher stays outside the primary navigation.
- Request offers name the carer and explain who confirms the time. Accepting an offer, sending an audio recording, cancelling and resetting use explicit actions and visible feedback.
- Large playback controls and optional read-aloud offer alternatives to text, while text messaging stays available when recording fails. The recording indicator includes elapsed time. A draft is shared only with explicit consent.
- Browser review identified radio feedback that briefly reverted during persistence and clipping in the header, form tracks, timeline and dashboard counters at 200% text. The current build provides immediate selection feedback and wraps the affected content.
- Browser tests capture both home screens, a confirmed request and a voice conversation in `test-results/screenshots/`.

## Remaining validation

Test the prototype with older adults and carers, including people who use screen readers, switch access or screen magnifiers. Verify VoiceOver and TalkBack announcements, browser zoom with the virtual keyboard, and real microphones in Chrome, Safari and Firefox. The recording test uses a simulated Chromium capture device. Playback volume, vibration and read-aloud depend on the browser and operating system. Actual recording transcription is pending, with a text messaging alternative available. Screen-reader and assistive-technology coverage still needs hands-on verification.

## Adaptive update

The adaptive setup, preview, persisted overrides and demo scenarios are exercised in `tests/accessibility.spec.ts`. The browser suite checks keyboard selection and focus, opt-in speech with a stubbed browser voice, mutually exclusive standard selection, skipping, combined needs at 320px with 200% root text, and sample profile isolation. Axe checks the setup and preview in addition to the original dashboard, dialog and settings coverage. The text test sets the root font size to 200% at a narrow CSS viewport. Test actual browser zoom and real assistive technology on target devices before a product release.
