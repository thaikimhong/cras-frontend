import { Component, input, linkedSignal } from '@angular/core';
import { LucideBuilding } from '@lucide/angular';

/**
 * Branch logo image drawn over a building icon, so the icon shows while the
 * image loads and stays when the URL is missing or broken.
 */
@Component({
  selector: 'app-branch-logo',
  imports: [LucideBuilding],
  template: `
    <span
      class="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-50 text-brand-600"
      [style.width.px]="size()"
      [style.height.px]="size()"
    >
      <svg lucideBuilding [size]="size() * 0.5"></svg>
      @if (src() && !failed()) {
        <img
          [src]="src()"
          alt=""
          class="absolute inset-0 size-full bg-white object-cover transition-opacity"
          [class.opacity-0]="!loaded()"
          (load)="loaded.set(true)"
          (error)="failed.set(true)"
        />
      }
    </span>
  `,
})
export class BranchLogo {
  readonly src = input<string | null>(null);
  readonly size = input(32);
  /** Resets whenever `src` changes, so a corrected URL is retried. */
  protected readonly failed = linkedSignal({ source: this.src, computation: () => false });
  /** The image stays invisible until it has actually loaded. */
  protected readonly loaded = linkedSignal({ source: this.src, computation: () => false });
}
