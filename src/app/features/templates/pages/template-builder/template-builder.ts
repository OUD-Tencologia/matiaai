import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { FormField } from '@shared/ui/form-field/form-field';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { Spinner } from '@shared/ui/spinner/spinner';
import { LetterheadPreview } from '../../components/letterhead-preview/letterhead-preview';
import {
  BuilderData,
  BuilderLayout,
  DEFAULT_BODY_FONT,
  DEFAULT_HEADING_FONT,
  FONT_OPTIONS,
  LAYOUT_LABELS,
  TEMPLATE_LIMITS,
  cssFontFamily,
  emptyBuilderData,
} from '../../data/document-template.models';
import { DocumentTemplateService, templateErrorMessage } from '../../data/document-template.service';

const HEX = /^#[0-9a-fA-F]{6}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Criar/editar timbre pelo formulário guiado, com pré-visualização ao vivo (spec 001, T060). */
@Component({
  selector: 'app-template-builder',
  imports: [FormsModule, CheckboxModule, InputTextModule, SelectModule, Button, FormField, PageHeader, Spinner, LetterheadPreview],
  templateUrl: './template-builder.html',
  styleUrl: './template-builder.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TemplateBuilder implements OnInit {
  private readonly service = inject(DocumentTemplateService);
  private readonly notify = inject(NotificationService);
  private readonly router = inject(Router);

  /** Parâmetro de rota `:id`; ausente = novo. */
  readonly id = signal<string | null>(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  protected readonly limits = TEMPLATE_LIMITS;
  protected readonly layouts: { value: BuilderLayout; label: string; hint: string }[] = [
    { value: 'classic', label: LAYOUT_LABELS.classic, hint: 'Logo e nome no topo, contatos no rodapé' },
    { value: 'side_band', label: LAYOUT_LABELS.side_band, hint: 'Faixa colorida à esquerda com logo e contatos' },
    { value: 'centered', label: LAYOUT_LABELS.centered, hint: 'Logo e nome centralizados, o mais tradicional' },
    { value: 'top_band', label: LAYOUT_LABELS.top_band, hint: 'Faixa colorida no topo com o nome por cima' },
    { value: 'footer_band', label: LAYOUT_LABELS.footer_band, hint: 'Topo limpo, contatos numa faixa no rodapé' },
  ];
  protected readonly fontes = FONT_OPTIONS;
  protected readonly cssFont = cssFontFamily;
  protected readonly fontePadrao = { heading: DEFAULT_HEADING_FONT, body: DEFAULT_BODY_FONT };

  readonly carregando = signal(false);
  readonly salvando = signal(false);
  readonly nome = signal('');
  readonly padrao = signal(false);
  readonly dados = signal<BuilderData>(emptyBuilderData());
  /** Logo: novo arquivo escolhido, URL para mostrar e pedido de remoção. */
  readonly logoArquivo = signal<File | null>(null);
  readonly logoUrl = signal<string | null>(null);
  readonly removerLogo = signal(false);
  readonly avisoLogo = signal<string | null>(null);
  readonly erroLogo = signal<string | null>(null);
  private urlLocal: string | null = null;
  private alterado = false;

  readonly editando = computed(() => !!this.id());
  readonly erros = computed(() => {
    const d = this.dados();
    const e: Record<string, string> = {};
    if (!d.office_name.trim()) e['office_name'] = 'Informe o nome do escritório.';
    if (d.email?.trim() && !EMAIL.test(d.email.trim())) e['email'] = 'E-mail inválido.';
    if (!HEX.test(d.primary_color)) e['primary_color'] = 'Use o formato #RRGGBB.';
    return e;
  });
  readonly valido = computed(() => !Object.keys(this.erros()).length && !this.erroLogo());
  readonly previewData = computed<BuilderData>(() => ({ ...this.dados(), has_logo: !!this.logoUrl() }));

  constructor() {
    inject(DestroyRef).onDestroy(() => this.liberarUrl());
  }

  ngOnInit(): void {
    const id = this.id();
    if (!id) return;
    this.carregando.set(true);
    this.service.list().subscribe({
      next: (lista) => {
        const t = lista.find((x) => x.id === id);
        this.carregando.set(false);
        if (!t || t.source !== 'builder' || !t.builder_data) {
          this.notify.warn('Este template não foi criado no formulário. Você pode renomeá-lo na lista.');
          void this.router.navigate(['/matia/templates']);
          return;
        }
        this.nome.set(t.name);
        this.dados.set({ ...emptyBuilderData(), ...t.builder_data });
        this.logoUrl.set(t.logo_url);
      },
      error: (err: unknown) => {
        this.carregando.set(false);
        this.notify.httpError(err, 'Não foi possível abrir o template.');
      },
    });
  }

  campo<K extends keyof BuilderData>(chave: K, valor: BuilderData[K]): void {
    this.dados.update((d) => ({ ...d, [chave]: valor }));
    this.alterado = true;
  }

  protected escolherLogo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    if (!file) return;
    this.erroLogo.set(null);
    this.avisoLogo.set(null);
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      this.erroLogo.set('O logo deve ser PNG ou JPG.');
      return;
    }
    if (file.size > TEMPLATE_LIMITS.logoBytes) {
      this.erroLogo.set('O logo passa do limite de 2 MB.');
      return;
    }
    this.liberarUrl();
    this.urlLocal = URL.createObjectURL(file);
    this.logoArquivo.set(file);
    this.logoUrl.set(this.urlLocal);
    this.removerLogo.set(false);
    this.alterado = true;
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth < TEMPLATE_LIMITS.logoMinWidth) {
        this.avisoLogo.set(`O logo tem ${img.naturalWidth} px de largura. Para sair nítido na impressão, use pelo menos ${TEMPLATE_LIMITS.logoMinWidth} px.`);
      }
    };
    img.src = this.urlLocal;
  }

  protected tirarLogo(): void {
    this.liberarUrl();
    this.logoArquivo.set(null);
    this.logoUrl.set(null);
    this.avisoLogo.set(null);
    this.erroLogo.set(null);
    this.removerLogo.set(true);
    this.alterado = true;
  }

  private liberarUrl(): void {
    if (this.urlLocal) URL.revokeObjectURL(this.urlLocal);
    this.urlLocal = null;
  }

  /** Campos para a API (sem `has_logo`, que o backend calcula). */
  private payload(): Omit<BuilderData, 'has_logo'> {
    const { has_logo: _ignorado, ...d } = this.dados();
    const limpar = (v?: string) => v?.replace(/\s+/g, ' ').trim() || undefined;
    return {
      layout: d.layout,
      office_name: d.office_name.trim(),
      tagline: limpar(d.tagline),
      address: limpar(d.address),
      phone: limpar(d.phone),
      email: limpar(d.email),
      website: limpar(d.website),
      primary_color: d.primary_color.toUpperCase(),
      heading_font: d.heading_font ?? DEFAULT_HEADING_FONT,
      body_font: d.body_font ?? DEFAULT_BODY_FONT,
    };
  }

  salvar(): void {
    if (!this.valido() || this.salvando()) return;
    this.salvando.set(true);
    const id = this.id();
    const nome = this.nome().trim() || this.dados().office_name.trim();
    const op = id
      ? this.service.update(id, { name: nome, data: this.payload(), logo: this.logoArquivo(), removeLogo: this.removerLogo() && !this.logoArquivo() })
      : this.service.createFromBuilder(this.payload(), nome, this.padrao(), this.logoArquivo());
    op.subscribe({
      next: (t) => {
        this.salvando.set(false);
        this.alterado = false;
        this.notify.success(`"${t.name}" foi salvo.`, id ? 'Template atualizado' : 'Template criado');
        void this.router.navigate(['/matia/templates']);
      },
      error: (err: unknown) => {
        this.salvando.set(false);
        this.notify.httpError(err, templateErrorMessage(err, 'Não foi possível salvar o template.'), 'Template não salvo');
      },
    });
  }

  cancelar(): void {
    void this.router.navigate(['/matia/templates']);
  }

  /** Usado pelo guard de saída (alterações não salvas). */
  temAlteracoes(): boolean {
    return this.alterado && !this.salvando();
  }
}
