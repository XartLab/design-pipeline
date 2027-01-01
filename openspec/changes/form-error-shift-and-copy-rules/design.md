## Decisions

- **A sibling of `layoutShift`, not an option of it.** One measures a cold load and must ignore
  input; the other exists because of input. They share the finding shape and the 4 px bound.
- **Leave the field by focusing the button.** That is what a press does, without clicking, so nothing
  is submitted. A disabled button takes no focus, so the field is then blurred.
- **Two tries per field.** Left as it was finds required-field errors; one letter finds format
  errors, and a required error that clears. Settling before the first reading keeps movement caused
  by typing out of the result.
- **Window coordinates.** Scroll anchoring may hold the button still while the page grows above it;
  the press lands by window position, so that is what is compared.
- **One load per field.** An autofocused field, or an error left by another field, would otherwise
  already have moved the button before the first reading.
- **Submission is blocked, not assumed.** Typing and leaving a field fires `change`, and some forms
  submit themselves on it; the pass cancels `submit` events and `form.submit()`.
- **Motion is waited out.** Finite animations finish and the button must hold still before a reading.
- **No form is a failure.** A declared pass that measured nothing must not read as held.

## Risks

- The page's typing handlers run, so a page that saves as you type will save the letter `a`. The
  guide says so; the verifier already refuses targets that are not local.
