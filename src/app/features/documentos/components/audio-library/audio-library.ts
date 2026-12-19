import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AudioStatusPoller } from '@core/audio/audio-status-poller.service';
import { ConfirmService } from '@core/confirm/confirm.service';
import { AUDIO_STATUS_LABELS, AudioEvidenceListItem, AudioStatus, audioStatusSeverity, formatDuration } from '@core/models';
import { NotificationService } from '@core/notification/notification.service';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { CellDirective } from '@shared/ui/data-table/cell.directive';
import { DataTable, DataTableColumn } from '@shared/ui/data-table/data-table';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { Subject, debounceTime } from 'rxjs';
import { AudioLibraryService } from '../../data/audio-library.service';

const POR_PAGINA = 20;
type FiltroStatus = AudioStatus | 'pending';

/** Aba "Áudios" de Meus Documentos (spec 007, T045, FR-032). */
@Component({
  selector: 'app-audio-library',
  imports: [DatePipe, FormsModule, InputTextModule, SelectModule, Badge, Button, CellDirective, DataTable],
  templateUrl: './audio-library.html',
  styleUrl: './audio-library.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AudioLibrary implements OnInit {
  private readonly service = inject(AudioLibraryService);
  private readonly notify = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  private readonly poller = inject(AudioStatusPoller);
  private readonly destroyRef = inject(DestroyRef);

  readonly itens = signal<AudioEvidenceListItem[]>([]);
  readonly loading = signal(true);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly totalPaginas = signal(1);
  readonly busca = signal('');
  readonly status = signal<FiltroStatus | null>(null);
  readonly ocupado = signal<string | null>(null);
  private readonly buscaDigitada = new Subject<void>();

  protected readonly colunas: DataTableColumn[] = [
    { field: 'original_name', header: 'Áudio' },
    { field: 'duration_ms', header: 'Duração', width: '120px' },
    { field: 'created_at', header: 'Enviado em', width: '150px' },
    { field: 'status', header: 'Status', width: '190px' },
    { field: 'acoes', header: 'Ações', width: '150px', align: 'right' },
  ];

  protected readonly opcoesStatus: Array<{ value: FiltroStatus; label: string }> = [
    { value: 'pending', label: 'Em andamento' },
    ...(Object.keys(AUDIO_STATUS_LABELS) as AudioStatus[]).map((value) => ({ value, label: AUDIO_STATUS_LABELS[value] })),
  ];

  protected readonly temFiltro = computed(() => !!(this.busca().trim() || this.status()));
  protected readonly duracao = formatDuration;
  protected readonly severidade = audioStatusSeverity;

  ngOnInit(): void {
    this.buscaDigitada.pipe(debounceTime(300), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.carregar(1));
    // Transcrição ou análise terminou: atualiza a linha
    this.poller.updates.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((u) =>
      this.itens.update((l) => l.map((a) => (a.id === u.id ? { ...a, ...u } : a))),
    );
    this.carregar(1);
  }

  carregar(pagina = this.pagina()): void {
    this.loading.set(true);
    this.service.list({ q: this.busca(), status: this.status() }, pagina, POR_PAGINA).subscribe({
      next: (r) => {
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
        this.notify.httpError(err, 'Não foi possível carregar seus áudios.');
      },
    });
  }

  onBusca(valor: string): void {
    this.busca.set(valor);
    this.buscaDigitada.next();
  }

  onStatus(valor: FiltroStatus | null): void {
    this.status.set(valor || null);
    this.carregar(1);
  }

  limparFiltros(): void {
    this.busca.set('');
    this.status.set(null);
    this.carregar(1);
  }

  abrir(a: AudioEvidenceListItem): void {
    const link = this.service.chatLink(a);
    this.router.navigate(link.commands, { queryParams: link.queryParams });
  }

  baixar(a: AudioEvidenceListItem): void {
    if (this.ocupado()) return;
    this.ocupado.set(a.id);
    this.service.downloadOriginal(a).subscribe({
      next: () => this.ocupado.set(null),
      error: (err: unknown) => {
        this.ocupado.set(null);
        this.notify.httpError(err, 'Não foi possível baixar o original.');
      },
    });
  }

  async excluir(a: AudioEvidenceListItem): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Excluir áudio',
      message: `Excluir "${a.original_name}"? O arquivo original, as transcrições e as análises serão apagados. Degravações já geradas continuam na aba Documentos gerados. Esta ação não pode ser desfeita.`,
      acceptLabel: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    this.ocupado.set(a.id);
    this.service.remove(a.id).subscribe({
      next: () => {
        this.ocupado.set(null);
        this.notify.success(`"${a.original_name}" foi excluído.`, 'Áudio excluído');
        this.carregar();
      },
      error: (err: unknown) => {
        this.ocupado.set(null);
        this.notify.httpError(err, 'Não foi possível excluir o áudio.');
      },
    });
  }

  irParaPagina(p: number): void {
    if (p < 1 || p > this.totalPaginas() || p === this.pagina()) return;
    this.carregar(p);
  }
}
