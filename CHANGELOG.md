# Changelog

Notable user-facing changes are recorded here, following
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Version numbers follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

The initial public release was prepared from the previously untagged development
history. Development changes stay under `Unreleased` until release preparation.

## [Unreleased]

## [1.0.4] - 2026-12-12

### Fixed

- Timestamp requests now require sponsor and fundraising segments to occur within
  the video and cover only the actual promotion or appeal. Description-only
  supporter links no longer qualify as skippable segments in the prompt.
- Sponsor and fundraising ranges now work when YouTube renders the timestamp
  response as one paragraph with line breaks.
- Timestamp requests explicitly require one entry per Markdown bullet to keep
  responses consistently formatted.

## [1.0.3] - 2026-12-03

### Changed

- Close chat after and Cancel button duration now default to 3 seconds. Existing
  saved settings are preserved.

### Fixed

- YouTube ad breaks no longer restart the video chat request or discard detected
  segments and cancellation choices. Chat requests wait until ads finish, and
  sponsor skipping stays inactive during YouTube ads.

## [1.0.2] - 2026-11-05

### Changed

- Save settings and Reset defaults stay visible in a fixed bottom bar. Debug
  logging, troubleshooting, and log export are grouped in a Debug settings accordion.
- Status notices float above the buttons and disappear after three seconds,
  keeping the bottom bar compact.

### Added

- Adjustable minimum video and segment lengths in settings. Videos default to a
  180-second minimum; sponsor, ad, and fundraising segments shorter than 20
  seconds are left in playback. Set either limit to 0 to remove it.

## [1.0.1] - 2026-10-21

### Fixed

- Sponsor and fundraising ranges are recognized when an AI response adds a
  different chapter timestamp before the range, restoring the cancellation
  countdown and automatic skipping for those segments.

## [1.0.0] - 2026-10-21

### Added

- AI-generated timestamp detection for sponsor segments, paid advertisements,
  fundraising, and donation appeals.
- Automatic skipping with a live cancellation countdown and remembered
  cancellation choices for the current video.
- Keyboard shortcuts for immediately skipping a marked segment.
- English, Ukrainian, and Russian interface and prompt support.
- Persistent timing settings, console-debug control, and explicit local log export.
- Automated tests, GitHub CI, release packaging, and contributor documentation.

### Changed

- Chat closes 5 seconds after a response settles by default, and console debug
  logging is disabled by default. Existing saved settings are preserved.
- The cancellation button's fill animates continuously throughout the countdown.
- Chat closure waits for a new AI timestamp response to settle and restarts when
  more content arrives. Response timeouts leave the panel open.

### Fixed

- Sponsor and fundraising ranges are recognized when an AI response repeats the
  start time as a leading chapter timestamp before the marked range.
- Pausing the video pauses the cancellation countdown and its animation. Playback
  resumes the remaining countdown without skipping while paused.
- Old chat history cannot start the closing countdown or reintroduce old ranges.
- Normal startup conditions and answers without skippable segments are logged
  as informational diagnostics rather than extension warnings.
- Media source resets, stale work after navigation, and other expected lifecycle
  events no longer appear as extension warnings. Actual failures still do.
