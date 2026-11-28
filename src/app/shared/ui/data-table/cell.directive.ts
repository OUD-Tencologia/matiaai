import { Directive, TemplateRef, inject, input } from '@angular/core';

/** Template de célula para `app-data-table`: `<ng-template appCell="status" let-row>…</ng-template>`. */
@Directive({ selector: 'ng-template[appCell]' })
export class CellDirective<T = unknown> {
  readonly field = input.required<string>({ alias: 'appCell' });
  readonly template = inject<TemplateRef<{ $implicit: T }>>(TemplateRef);
}
