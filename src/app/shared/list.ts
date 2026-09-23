import { Signal, computed, signal } from '@angular/core';

/**
 * Client-side paging over an already-filtered list (for endpoints that
 * return every row, e.g. /branches, /doctors, /departments).
 */
export function clientPaging<T>(source: Signal<T[]>, initialSize = 10) {
  const requestedPage = signal(1);
  const pageSize = signal(initialSize);
  const total = computed(() => source().length);
  const pageCount = computed(() => Math.max(1, Math.ceil(total() / pageSize())));
  const page = computed(() => Math.min(requestedPage(), pageCount()));
  const rows = computed(() => source().slice((page() - 1) * pageSize(), page() * pageSize()));
  const offset = computed(() => (page() - 1) * pageSize());

  return {
    page,
    pageSize: pageSize.asReadonly(),
    total,
    rows,
    /** Row number offset for the "No." column. */
    offset,
    setPage: (p: number) => requestedPage.set(p),
    setPageSize: (size: number) => {
      pageSize.set(size);
      requestedPage.set(1);
    },
    reset: () => requestedPage.set(1),
  };
}

/** Case-insensitive "does any field contain the query". */
export function matches(query: string, ...fields: (string | null | undefined)[]): boolean {
  const q = query.trim().toLowerCase();
  return !q || fields.some((f) => f?.toLowerCase().includes(q));
}

/**
 * Trimmed form values → API body. Blank optional fields are omitted on create
 * and sent as `null` on update (so clearing a field clears it).
 */
export function optionalFields<K extends string>(
  values: Record<K, string>,
  keys: readonly K[],
  forUpdate: boolean,
): Partial<Record<K, string | null>> {
  const body: Partial<Record<K, string | null>> = {};
  for (const key of keys) {
    const value = values[key].trim();
    if (value) body[key] = value;
    else if (forUpdate) body[key] = null;
  }
  return body;
}
