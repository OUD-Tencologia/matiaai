import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { CellDirective } from './cell.directive';
import { DataTable, DataTableColumn } from './data-table';

interface Row { id: string; nome: string; status: string }

@Component({
  imports: [DataTable, CellDirective],
  template: `
    <app-data-table [rows]="rows()" [columns]="cols" [loading]="loading()" emptyTitle="Nenhum usuário">
      <ng-template appCell="status" let-row><span class="status-cell">{{ row.status }}!</span></ng-template>
    </app-data-table>
  `,
})
class Host {
  cols: DataTableColumn[] = [
    { field: 'nome', header: 'Nome', sortable: true },
    { field: 'status', header: 'Status' },
  ];
  rows = signal<Row[]>([{ id: '1', nome: 'Ana', status: 'ativo' }]);
  loading = signal(false);
}

describe('DataTable (app-data-table)', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideNoopAnimations()] }));

  it('renders headers, plain cells and custom cell templates', () => {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(Array.from(el.querySelectorAll('th')).map((t) => t.textContent?.trim())).toEqual(['Nome', 'Status']);
    expect(el.textContent).toContain('Ana');
    expect(el.querySelector('.status-cell')?.textContent).toBe('ativo!');
  });

  it('shows skeleton rows while loading', () => {
    const f = TestBed.createComponent(Host);
    f.componentInstance.loading.set(true);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('table[aria-busy="true"]')).toBeTruthy();
    expect(el.querySelectorAll('app-skeleton').length).toBeGreaterThan(0);
  });

  it('shows the empty state when there are no rows', () => {
    const f = TestBed.createComponent(Host);
    f.componentInstance.rows.set([]);
    f.detectChanges();
    expect(f.nativeElement.querySelector('app-empty-state')?.textContent).toContain('Nenhum usuário');
  });

  it('selects rows by click and keyboard when selectable', () => {
    @Component({
      imports: [DataTable],
      template: `<app-data-table [rows]="rows" [columns]="cols" selectable [selectedKey]="sel()" (rowClick)="sel.set($event.id)" />`,
    })
    class SelectHost {
      cols: DataTableColumn[] = [{ field: 'nome', header: 'Nome' }];
      rows: Row[] = [{ id: '1', nome: 'Ana', status: 'ativo' }, { id: '2', nome: 'Bia', status: 'ativo' }];
      sel = signal<string | null>(null);
    }
    const f = TestBed.createComponent(SelectHost);
    f.detectChanges();
    const trs = (): HTMLElement[] => Array.from(f.nativeElement.querySelectorAll('tbody tr'));
    expect(trs()[0].getAttribute('tabindex')).toBe('0');
    expect(trs()[0].getAttribute('aria-selected')).toBe('false');

    trs()[1].click();
    f.detectChanges();
    expect(f.componentInstance.sel()).toBe('2');
    expect(trs()[1].classList).toContain('app-table__row--selected');

    trs()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    f.detectChanges();
    expect(f.componentInstance.sel()).toBe('1');
    expect(trs()[0].getAttribute('aria-selected')).toBe('true');
  });
});
