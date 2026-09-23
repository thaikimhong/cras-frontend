import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';

/** Stand-in for pages whose design hasn't been built yet. */
@Component({
  selector: 'app-placeholder',
  template: `
    <div class="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
      <h1 class="text-lg font-semibold text-slate-900">{{ title() }}</h1>
      <p class="mt-2 text-sm text-slate-500">This page will be built from its design image.</p>
    </div>
  `,
})
export class Placeholder {
  protected readonly title = toSignal(inject(ActivatedRoute).title.pipe(map((t) => t?.replace(' · CRAS', ''))));
}
