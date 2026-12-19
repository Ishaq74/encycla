# Canonical Encycla mainline integration

The production repository is **Ishaq74/encycla**, and the production branch is **main**.

The mainline being integrated here is the public `polbotweb/encycla` history at the reviewed source commit. Its Git history contains the current `Ishaq74/main` commit as an ancestor, followed by 81 additional commits. The integration workflow merges that history without rewriting the common ancestry.

The merge is not promoted until the target repository's formatting, docs-link check, lint, TypeScript, question-bank validation, coverage suite, production dependency audit, client/server build, no-connector build check, desktop/mobile Playwright tests, Docker build and secret scan pass.

A moderate `semver` ReDoS advisory in the upstream lockfile is remediated with the patched 7.8.6 release. The source bank and its Wikimedia/Wikipedia attribution metadata are preserved. The unofficial AGPL TikTok connector remains optional and disabled by default.

After validation, this temporary integration workflow and branch are removed. Routine development and production continue on `Ishaq74/encycla:main`.
