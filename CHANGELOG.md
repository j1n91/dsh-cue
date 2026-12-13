# Changelog

All notable changes to dsh-cue are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-13

First public release, verified on DeepSeek Harness `0.3.0-rc.1` for macOS.

### Added

- Native notifications for a finished turn, a hit output limit, a failure, a waiting
  approval, a waiting question, and a plan awaiting review.
- One live notification per session, replaced rather than stacked.
- Silence while the window has focus, and a 1.2-second grace window for approvals and
  questions.
- Exact withdrawal when the window regains focus or when a request is resolved.
- Click to bring the window forward and open the session.
- Four inline options on the plugin row, read at decision time and following the interface
  language.
- Plain-text bodies with Markdown removal and natural-boundary truncation.
- Plugin details that follow the interface language: each locale points its detail document
  at the matching README.

### Notes

- No bundler and no runtime dependency: the Host uses only packages the Harness provides,
  and the Client is a single hand-written module.

[0.1.0]: https://github.com/j1n91/dsh-cue/releases/tag/v0.1.0
