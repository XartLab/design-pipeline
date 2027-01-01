## Decisions

- **The judge is the owner's next choice.** The agent does not grade itself, and the question is one it
  cannot have seen. `taste test` replays the past; this looks forward.
- **Hidden until they answer.** A guess the owner has heard pulls their choice and then agrees with itself.
  The ask says only that a forecast is locked. With an art director the owner hears a recommendation, so
  there is no forecast.
- **The reason counts as much as the letter.** Right for another reason is not understanding, so both
  reasons come back every time.
- **`none` is an answer.** An agent that expects all three to be turned down should say so before asking.
- **Once, and for these versions.** The lock is bound to the descriptions of the versions shown, cannot be
  changed or made again after it was dropped, and is used up by the answer. Nothing here can tell a second
  thought from one that has heard the owner. Any answer on these versions, a refusal of all included, closes
  them for guessing. Pictures redrawn under the same descriptions count as the same versions: that loses a
  grade and never gains one.
- **In conversation the question carries its own id,** made from the versions and the occasion in any order.
  The component, surface and tags are left out of the id, or another tag would buy a second guess.
  A pick recorded by hand with what it was taken over closes the question too; a refusal recorded by hand
  names no versions, so it cannot. The pick names its lock, so a lock file that could not be rewritten never
  lets one answer count twice. The pick is built from what was locked, so it cannot be reworded to fit.
- **Open locks live beside the taste folder, not in it.** That folder may be committed and read by the owner;
  an unanswered guess is neither. Once answered, only the ids stay.
- **Counted across projects, without words.** One project has a few picks, too few to show a trend. The
  shared file holds the date, the hashed project, the surface, the number of versions and right or wrong.
- **Last ten against the rest.** A single share hides the direction. The count names no release; its dates
  do that.
- **A missing or unwritable count never costs the pick.** The verdict is saved first.
- **`line` is a pointer.** An agent that reads the fields does not need them again. Measured over the first
  five answers of a web project: 27,041 characters before, 20,690 after.
- **Unknown names still get the whole help,** so a mistyped command finds its neighbours.
