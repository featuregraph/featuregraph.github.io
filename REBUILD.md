# Rebuild handoff: public website

This repository contains the static site source. From a clean checkout run `python3 -m http.server 8000 --bind 127.0.0.1` at the root. Open the local index, `/program/` and `/demo.html` to check navigation and inspect browser errors. There is no package build required for these pages; check absolute links and asset URLs separately because they can point at production during a local preview.

- `program/index.html`: research program, milestones, filterable project directory. Preserve IDs used by deep links.
- `demo.html`: static recorded demonstration; not the current live Qwen service.
- `styles.css` and `theme.css`: shared styling. Keep source HTML and assets in git; never reconstruct a page from a screenshot.
- `CNAME` and `.nojekyll`: custom hostname and static publishing. See README for the expected GitHub Pages source (main, repository root); verify Pages settings and deployment independently. DNS and HTTPS are external configuration, not a build artifact.

The [Qwen workspace](https://github.com/featuregraph/featuregraph-workspace/blob/main/REBUILD.md) is a separate application. Links to external assistants, services, and publication hosts do not reproduce those services. Verify link targets rather than assuming this repo owns their code. A preview is not permission to publish; do not modify DNS or deployment settings as part of a content check.
