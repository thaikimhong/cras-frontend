import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowLeft, LucideChevronRight } from '@lucide/angular';

export interface Crumb {
  label: string;
  link?: string;
}

/** Breadcrumb + title + subtitle; projected content is the right-hand action area. */
@Component({
  selector: 'app-page-header',
  imports: [RouterLink, LucideArrowLeft, LucideChevronRight],
  template: `
    <nav class="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-slate-500" aria-label="Breadcrumb">
      @if (back(); as back) {
        <a [routerLink]="back.link" class="mr-2 flex items-center gap-1.5 font-medium text-slate-700 hover:text-brand-600">
          <svg lucideArrowLeft [size]="15"></svg> {{ back.label }}
        </a>
      }
      @for (crumb of crumbs(); track crumb.label; let last = $last) {
        @if (crumb.link) {
          <a [routerLink]="crumb.link" class="hover:text-brand-600">{{ crumb.label }}</a>
        } @else {
          <span [class.font-medium]="last" [class.text-slate-800]="last">{{ crumb.label }}</span>
        }
        @if (!last) {
          <svg lucideChevronRight [size]="14"></svg>
        }
      }
    </nav>
    <div class="mt-3 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-slate-900 sm:text-3xl">{{ title() }}</h1>
        @if (subtitle()) {
          <p class="mt-1 text-sm text-slate-500">{{ subtitle() }}</p>
        }
      </div>
      <div class="flex items-center gap-2"><ng-content /></div>
    </div>
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
  readonly crumbs = input<Crumb[]>([]);
  readonly back = input<{ label: string; link: string }>();
}
