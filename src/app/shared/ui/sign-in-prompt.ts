import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideLogIn } from '@lucide/angular';

/** Shown on portal pages that need patient data when no one is signed in. */
@Component({
  selector: 'app-sign-in-prompt',
  imports: [RouterLink, LucideLogIn],
  template: `
    <div class="flex flex-col items-center gap-3 rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
      <span class="flex size-12 items-center justify-center rounded-full bg-teal-50 text-teal-600">
        <svg lucideLogIn [size]="22"></svg>
      </span>
      <p class="text-sm font-medium text-slate-900">{{ message() }}</p>
      <div class="flex items-center gap-3">
        <a routerLink="/login" class="btn-primary">Sign in</a>
        <a routerLink="/register" class="text-sm font-medium text-slate-600 hover:text-slate-900">Create an account</a>
      </div>
    </div>
  `,
})
export class SignInPrompt {
  readonly message = input('Sign in to continue.');
}
