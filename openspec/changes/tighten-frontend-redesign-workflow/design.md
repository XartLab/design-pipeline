# Frontend workflow correction

## Diagnosis and scope

The UI branch in workflow-core.cjs reused the film INTAKE and then returned one broad work action.
Its legacy delivered flag is not proof of browser coverage or visual quality. Stage documentation
already provides version-bound native task review, so this change connects the frontend entry to
those contracts rather than introducing another gate or receipt.

The maintained skill source is skill/. The compatibility skill read at the host is older content;
this change does not replace shared host installations or claim that all hosts now use these bytes.

## Decisions

- UI intake uses the same existing intake stage/decide command. It first tells the executor to use
  conversation facts and ask only missing decisions, including the actual redesign depth.
- Every UI work action names the frontend guide. Quick work keeps one bounded fix; wider work
  starts with a representative, realistic page and states before applying a system across pages.
- Existing direction-preview applicability handles open style exploration and inherited/user-fixed
  styles. A style waiver does not grant acceptance of an implementation sample.
- Existing native visual.review and depends_on carry owner feedback and invalidate stale versions.
  Ordinary legacy project-root next/decide remains guidance; it does not enforce the page inventory.
- Existing state-coverage validates declared states, not inventory completeness or the truth of
  evidence strings. The executor reconciles the brief inventory and opens actual evidence files.
- UI legacy done explicitly reports visualAcceptance=not-evaluated. A delivered path is not approval.

## Ownership and compatibility

Root owns the new OpenSpec change, workflow-core.cjs, existing workflow tests and the additive
package-resources required entry. A documentation worker owns frontend-redesign.md, SKILL.md links,
and additive frontend sections of stages.md/qa-checklist.md. Preserve the pre-existing film, video
reference, package resource and workflow test edits. No new test file or package dependency is needed.

## Verification

Exercise public next/decide for UI standard/full/quick, inherited brief answers, work guide dispatch,
replicate behavior and honest delivery status. Reuse existing native review tests for pending,
rejected and stale evidence. Run focused tests, npm test and npm run specs:check.

Broad Code-Intel inspection failed on this host: doctor bootstrap readiness failed after evidence.graph
reported JSON input above 8388608 bytes. Continue with bounded rg/direct inspection; do not treat
the missing graph as repository understanding. The failure does not change project behavior.
