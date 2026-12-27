import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

export const ok = <T>(data: T) => ({ success: true, message: 'ok', data });
export const fail = (message: string, status: number) =>
  [{ success: false, message }, { status, statusText: 'Error' }] as const;

/** Configures TestBed with router + fake HTTP backend; returns the backend and a navigate spy. */
export async function setupPage(component: Type<unknown>) {
  await TestBed.configureTestingModule({
    imports: [component],
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  }).compileComponents();
  const backend = TestBed.inject(HttpTestingController);
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  return { backend, navigate };
}

/** Small DOM driver for a rendered component. */
export function driver<T>(fixture: ComponentFixture<T>) {
  const el = fixture.nativeElement as HTMLElement;
  const q = <E extends Element = HTMLElement>(selector: string) => el.querySelector<E>(selector)!;
  return {
    el,
    q,
    type(selector: string, value: string) {
      const input = q<HTMLInputElement>(selector);
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      fixture.detectChanges();
    },
    select(selector: string, value: string) {
      const select = q<HTMLSelectElement>(selector);
      select.value = value;
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    },
    submit() {
      q<HTMLButtonElement>('button[type=submit]').click();
      fixture.detectChanges();
    },
    text: () => el.textContent ?? '',
  };
}
