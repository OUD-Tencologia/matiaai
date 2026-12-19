import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { Subject, debounceTime } from 'rxjs';
import { ConfirmService } from '@core/confirm/confirm.service';
import { GENERATED_DOC_TYPE_LABELS, GeneratedDocType, GeneratedDocument, legalDocTypeLabel } from '@core/models';
import { NotificationService } from '@core/notification/notification.service';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { CellDirective } from '@shared/ui/data-table/cell.directive';
import { DataTable, DataTableColumn } from '@shared/ui/data-table/data-table';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { RenameDocumentModal } from '../../components/rename-document-modal/rename-document-modal';
import { AudioLibrary } from '../../components/audio-library/audio-library';
import { ActivatedRoute } from '@angular/router';
import { DocumentsLibraryService, LibraryDocument, libraryErrorMessage } from '../../data/documents-library.service';

const POR_PAGINA = 20;

/** "Meus Documentos": histórico dos Word gerados, com busca, filtros, baixar, renomear, excluir e abrir a conversa. */
@Component({
  selector: 'app-documentos',
  imports: [DatePipe, FormsModule, InputTextModule, SelectModule, Badge, Button, CellDirective, DataTable, PageHeader, RenameDocumentModal, AudioLibrary],
  templateUrl: './documentos.html',
  styleUrl: './documentos.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Documentos implements OnInit {
  private readonly service = inject(DocumentsLibraryService);
  private readonly notify = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  /** Spec 007: aba "Documentos gerados" | "Áudios" (?aba=audios) */
  readonly aba = signal<'documentos' | 'audios'>(inject(ActivatedRoute).snapshot.queryParamMap.get('aba') === 'audios' ? 'audios' : 'documentos');

  readonly itens = signal<LibraryDocument[]>([]);
  readonly loading = signal(true);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly totalPaginas = signal(1);

  readonly busca = signal('');
  readonly tipo = signal<GeneratedDocType | null>(null);
  readonly de = signal('');
  readonly ate = signal('');
  /** Documento com download/exclusão em andamento */
  readonly ocupado = signal<string | null>(null);

  readonly renomeando = signal<LibraryDocument | null>(null);
  readonly renomearAberto = signal(false);

  private readonly buscaDigitada = new Subject<void>();

  protected readonly colunas: DataTableColumn[] = [
    { field: 'title', header: 'Documento' },
    { field: 'legal_doc_type', header: 'Tipo', width: '140px' },
    { field: 'template_name_snapshot', header: 'Modelo', width: '180px' },
    { field: 'created_at', header: 'Gerado em', width: '150px' },
    { field: 'acoes', header: 'Ações', width: '190px', align: 'right' },
  ];

  protected readonly opcoesTipo = (Object.keys(GENERATED_DOC_TYPE_LABELS) as GeneratedDocType[]).map((value) => ({
    value,
    label: value === 'outro' ? 'Outro' : GENERATED_DOC_TYPE_LABELS[value],
  }));

  protected readonly temFiltro = computed(() => !!(this.busca().trim() || this.tipo() || this.de() || this.ate()));
  protected readonly periodoInvalido = computed(() => !!(this.de() && this.ate() && this.de() > this.ate()));
  protected readonly resumo = computed(() => {
    const t = this.total();
    if (!t) return '';
    const ini = (this.pagina() - 1) * POR_PAGINA + 1;
    const fim = Math.min(t, ini + this.itens().length - 1);
    return `${ini}–${fim} de ${t} documento${t === 1 ? '' : 's'}`;
  });

  protected readonly tipoLabel = legalDocTypeLabel;

  ngOnInit(): void {
    this.buscaDigitada.pipe(debounceTime(300), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.carregar(1));
    this.carregar(1);
  }

  carregar(pagina = this.pagina()): void {
    if (this.periodoInvalido()) return;
    this.loading.set(true);
    this.service
      .list({ q: this.busca(), legal_doc_type: this.tipo(), from: this.de() || null, to: this.ate() || null }, pagina, POR_PAGINA)
      .subscribe({
        next: (r) => {
          // Excluí o último da página: volta uma
          if (!r.items.length && r.page > 1 && r.total > 0) {
            this.carregar(r.page - 1);
            return;
          }
          this.itens.set(r.items);
          this.total.set(r.total);
          this.pagina.set(r.page);
          this.totalPaginas.set(Math.max(1, r.totalPages));
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.notify.httpError(err, libraryErrorMessage(err, 'Não foi possível carregar seus documentos.'));
        },
      });
  }

  onBusca(valor: string): void {
    this.busca.set(valor);
    this.buscaDigitada.next();
  }

  onFiltro(campo: 'tipo' | 'de' | 'ate', valor: string | GeneratedDocType | null): void {
    if (campo === 'tipo') this.tipo.set((valor as GeneratedDocType) || null);
    if (campo === 'de') this.de.set((valor as string) || '');
    if (campo === 'ate') this.ate.set((valor as string) || '');
    this.carregar(1);
  }

  limparFiltros(): void {
    this.busca.set('');
    this.tipo.set(null);
    this.de.set('');
    this.ate.set('');
    this.carregar(1);
  }

  baixar(doc: LibraryDocument): void {
    if (this.ocupado()) return;
    this.ocupado.set(doc.id);
    this.service.download(doc).subscribe({
      next: () => this.ocupado.set(null),
      error: (err: unknown) => {
        this.ocupado.set(null);
        this.notify.httpError(err, libraryErrorMessage(err, 'Não foi possível baixar o documento.'), 'Baixar documento');
      },
    });
  }

  abrirConversa(doc: LibraryDocument): void {
    const queryParams: Record<string, string> = { conversation: doc.conversation_id };
    if (doc.source_message_id) queryParams['message'] = doc.source_message_id;
    this.router.navigate(['/matia/chat'], { queryParams });
  }

  renomear(doc: LibraryDocument): void {
    this.renomeando.set(doc);
    this.renomearAberto.set(true);
  }

  aoRenomear(doc: GeneratedDocument): void {
    this.itens.update((lista) => lista.map((d) => (d.id === doc.id ? { ...d, title: doc.title, filename: doc.filename } : d)));
  }

  async excluir(doc: LibraryDocument): Promise<void> {
    if (!(await this.confirm.confirmDelete(`o documento "${doc.title}"`))) return;
    this.ocupado.set(doc.id);
    this.service.remove(doc.id).subscribe({
      next: () => {
        this.ocupado.set(null);
        this.notify.success(`"${doc.title}" foi excluído.`, 'Documento excluído');
        this.carregar();
      },
      error: (err: unknown) => {
        this.ocupado.set(null);
        this.notify.httpError(err, libraryErrorMessage(err, 'Não foi possível excluir o documento.'), 'Excluir documento');
        if ((err as { status?: number })?.status === 404) this.carregar();
      },
    });
  }

  trocarAba(aba: 'documentos' | 'audios'): void {
    this.aba.set(aba);
    this.router.navigate([], { queryParams: { aba: aba === 'audios' ? 'audios' : null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  irParaPagina(p: number): void {
    if (p < 1 || p > this.totalPaginas() || p === this.pagina()) return;
    this.carregar(p);
  }

  protected tamanho(bytes: number): string {
    return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
}
