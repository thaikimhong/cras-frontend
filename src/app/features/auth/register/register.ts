import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  LucideArrowRight,
  LucideCircleAlert,
  LucideEye,
  LucideEyeOff,
  LucideKeyRound,
  LucideLoaderCircle,
  LucideMail,
  LucidePhone,
  LucideUser,
  LucideUserPlus,
} from '@lucide/angular';
import { apiErrorMessage } from '../../../core/api/api';
import { AuthService } from '../../../core/auth/auth.service';
import { passwordsMatch } from '../../../shared/validators';

@Component({
  selector: 'app-register',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    LucideArrowRight,
    LucideCircleAlert,
    LucideEye,
    LucideEyeOff,
    LucideKeyRound,
    LucideLoaderCircle,
    LucideMail,
    LucidePhone,
    LucideUser,
    LucideUserPlus,
  ],
  templateUrl: './register.html',
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      fullName: ['', [Validators.required, Validators.maxLength(100)]],
      tel: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(20)]],
      email: ['', [Validators.email]],
      username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected showError(field: 'fullName' | 'tel' | 'email' | 'username' | 'password'): boolean {
    const control = this.form.controls[field];
    return control.invalid && control.touched;
  }

  protected showMismatch(): boolean {
    const confirmPassword = this.form.controls.confirmPassword;
    return this.form.hasError('mismatch') && confirmPassword.touched;
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { fullName, tel, email, username, password } = this.form.getRawValue();
    this.submitting.set(true);
    this.errorMessage.set(null);

    this.auth
      .register({
        fullName: fullName.trim(),
        tel: tel.trim(),
        username: username.trim(),
        password,
        ...(email.trim() ? { email: email.trim() } : {}),
      })
      .subscribe({
        next: () => this.router.navigateByUrl('/portal'),
        error: (err: unknown) => {
          this.errorMessage.set(apiErrorMessage(err));
          this.submitting.set(false);
        },
      });
  }
}
