import { AbstractControl, ValidationErrors } from '@angular/forms';

/** FormGroup-level validator for a `password` + `confirmPassword` pair. */
export function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password && confirm && password !== confirm ? { mismatch: true } : null;
}
