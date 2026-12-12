# Repository workflow preferences

- Follow `.editorconfig` indentation, wrap code around 100 columns, and expand
  dense objects and CSS rules across lines. Leave at least one blank line between
  methods, function declarations, CSS rules, and distinct logical blocks; separate
  guard clauses and returns from surrounding work. Keep related simple assignments
  together. Always use braces and multiline bodies for conditionals and loops,
  even when the body contains only one statement. Avoid nested ternaries; use
  descriptive intermediate variables and explicit branches for multi-step decisions
  instead of burying them in chained expressions. Explain non-obvious assumptions
  and behavior with comments rather than narrating straightforward statements.

- Keep only the current release ZIP and checksum in `dist/`; packaging removes
  other versioned release artifacts only after the new pair is written successfully.
  Remove extracted verification folders after their checks are complete.

- Make changes on a short-lived working branch and submit them through a pull request targeting the default branch. Do not commit or push directly to the default branch. Follow the signed commit and validation requirements in `CONTRIBUTING.md`.

- Before pushing a working branch or creating a PR, pause for hands-on testing of new or changed features with the user. Keep changes local until the user confirms manual testing is complete. Automated tests and isolated UI checks supplement this step; they do not replace it.

- Complete the full workflow for requested repository changes: implement, validate, create signed Conventional Commits, push the working branch, open a PR, wait for required checks, resolve failures, squash-merge once repository requirements pass, sync the local default branch, and clean up merged working branches. Do not stop after opening a PR or ask for confirmation at each routine step. When the task includes a release, complete the documented release process and verify publication before cleanup. Stop only for a blocker that requires user input; do not bypass repository protections.

- After a fix is merged and its new release is successfully published, automatically delete the local working branches used for that fix without asking again. Switch to the repository's default branch first, and use safe deletion (`git branch -d`) after confirming the branches are merged. Preserve the default branch, branches with unmerged work, and branches checked out in other worktrees.

- For documentation-only or other changes that do not need a release, clean up the merged local working branches after the PR is merged and the local default branch is synced.
