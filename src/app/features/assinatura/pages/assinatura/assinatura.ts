import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ConfirmService } from '@core/confirm/confirm.service';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { FormField } from '@shared/ui/form-field/form-field';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { Spinner } from '@shared/ui/spinner/spinner';
import { SignaturePreview } from '../../components/signature-preview/signature-preview';
import {
  CLOSING_SUGGESTIONS,
  OAB_REGEX,
  QUALIFICATION_SUGGESTIONS,
  SIGNATURE_LIMITS,
  Signature,
  SignatureData,
  UFS,
  formatSignatureLine,
  normalizeOab,
} from '../../data/signature.models';
import { SignatureService, signatureErrorMessage } from '../../data/signature.service';

interface Campos {
  display_name: string;
  qualification: string;
  oab_number: string;
  oab_uf: string;
  city: string;
  closing_text: string;
}

const VAZIO: Campos = { display_name: '', qualification: 'Advogado', oab_number: '', oab_uf: '', city: '', closing_text: '' };

/** "Minha Assinatura": bloco de assinatura dos documentos gerados (spec 001, US3). */
@Component({
  selector: 'app-assinatura',
  imports: [FormsModule, CheckboxModule, InputTextModule, SelectModule, Button, FormField, PageHeader, Spinner, SignaturePreview],
  templateUrl: './assinatura.html',
  styleUrl: './assinatura.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Assinatura implements OnInit {
  private readonly service = inject(SignatureService);
  private readonly notify = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);

  protected readonly limits = SIGNATURE_LIMITS;
  protected readonly ufs = UFS.map((uf) => ({ label: uf, value: uf }));
  protected readonly qualificacoes = QUALIFICATION_SUGGESTIONS;
  protected readonly fechos = CLOSING_SUGGESTIONS;

  readonly carregando = signal(true);
  readonly salvando = signal(false);
  readonly existente = signal<Signature | null>(null);
  readonly dados = signal<Campos>({ ...VAZIO });
  /** Imagem: novo arquivo escolhido e URL para mostrar. */
  readonly imagemArquivo = signal<File | null>(null);
  readonly imagemUrl = signal<string | null>(null);
  readonly erroImagem = signal<string | null>(null);
  readonly avisoImagem = signal<string | null>(null);
  readonly naoPerguntar = signal(false);
  /** Mostra os erros dos campos obrigatórios só depois da primeira tentativa de salvar. */
  readonly tentouSalvar = signal(false);
  private urlLocal: string | null = null;

  readonly erros = computed(() => {
    const d = this.dados();
    const e: Partial<Record<keyof Campos, string>> = {};
    if (!d.display_name.trim()) e.display_name = 'Informe seu nome como deve aparecer na assinatura.';
    if (!d.qualification.trim()) e.qualification = 'Informe a qualificação (ex.: Advogado).';
    const oab = normalizeOab(d.oab_number);
    if (!oab) e.oab_number = 'Informe o número da OAB.';
    else if (!OAB_REGEX.test(oab)) e.oab_number = 'Use de 1 a 7 dígitos, com uma letra opcional no fim (ex.: 12345A).';
    if (!d.oab_uf) e.oab_uf = 'Escolha a UF da OAB.';
    return e;
  });
  readonly valido = computed(() => !Object.keys(this.erros()).length && !this.erroImagem());
  readonly linhaFormatada = computed(() => {
    const d = this.dados();
    return d.qualification.trim() && d.oab_number.trim() && d.oab_uf ? formatSignatureLine(d) : '';
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.liberarUrl());
  }

  ngOnInit(): void {
    this.service.get().subscribe({
      next: (s) => {
        this.aplicar(s);
        this.carregando.set(false);
      },
      error: (err: unknown) => {
        this.carregando.set(false);
        this.notify.httpError(err, 'Não foi possível carregar sua assinatura.');
      },
    });
    this.service.skipConfirmation().subscribe({ next: (v) => this.naoPerguntar.set(v), error: () => undefined });
  }

  private aplicar(s: Signature | null): void {
    this.existente.set(s);
    this.dados.set(
      s
        ? {
            display_name: s.display_name,
            qualification: s.qualification,
            oab_number: s.oab_number,
            oab_uf: s.oab_uf,
            city: s.city ?? '',
            closing_text: s.closing_text ?? '',
          }
        : { ...VAZIO },
    );
    this.liberarUrl();
    this.imagemArquivo.set(null);
    this.imagemUrl.set(s?.image_url ?? null);
  }

  campo<K extends keyof Campos>(chave: K, valor: Campos[K]): void {
    this.dados.update((d) => ({ ...d, [chave]: valor ?? '' }));
  }

  protected escolherImagem(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    if (!file) return;
    this.erroImagem.set(null);
    this.avisoImagem.set(null);
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      this.erroImagem.set('A imagem deve ser PNG ou JPG.');
      return;
    }
    if (file.size > SIGNATURE_LIMITS.imageBytes) {
      this.erroImagem.set('A imagem passa do limite de 1 MB.');
      return;
    }
    this.liberarUrl();
    this.urlLocal = URL.createObjectURL(file);
    this.imagemArquivo.set(file);
    this.imagemUrl.set(this.urlLocal);
  }

  /** Descarta a imagem escolhida e não salva; ou remove a imagem já salva no servidor. */
  protected async tirarImagem(): Promise<void> {
    this.erroImagem.set(null);
    this.avisoImagem.set(null);
    if (this.imagemArquivo()) {
      this.liberarUrl();
      this.imagemArquivo.set(null);
      this.imagemUrl.set(this.existente()?.image_url ?? null);
      return;
    }
    if (!this.existente()?.image_url) return;
    this.service.removeImage().subscribe({
      next: (s) => {
        this.existente.set(s);
        this.imagemUrl.set(null);
        this.notify.success('A imagem foi removida. Os próximos documentos saem com a linha para assinar à mão.', 'Imagem removida');
      },
      error: (err: unknown) => this.notify.httpError(err, signatureErrorMessage(err, 'Não foi possível remover a imagem.')),
    });
  }

  private liberarUrl(): void {
    if (this.urlLocal) URL.revokeObjectURL(this.urlLocal);
    this.urlLocal = null;
  }

  private payload(): SignatureData {
    const d = this.dados();
    const limpar = (v: string) => v.replace(/\s+/g, ' ').trim();
    return {
      display_name: limpar(d.display_name),
      qualification: limpar(d.qualification),
      oab_number: normalizeOab(d.oab_number),
      oab_uf: d.oab_uf,
      city: limpar(d.city) || null,
      closing_text: limpar(d.closing_text) || null,
    };
  }

  salvar(): void {
    this.tentouSalvar.set(true);
    if (!this.valido() || this.salvando()) return;
    this.salvando.set(true);
    const novo = !this.existente();
    this.service.save(this.payload(), this.imagemArquivo()).subscribe({
      next: (s) => {
        this.salvando.set(false);
        this.aplicar(s);
        if (s.warnings?.includes('IMAGE_BACKGROUND_NOT_WHITE')) {
          this.avisoImagem.set('A imagem parece ter fundo colorido. No documento, ela pode aparecer com um retângulo atrás. Prefira fundo branco ou transparente.');
        }
        this.notify.success('Ela vai aparecer no fim dos documentos Word gerados.', novo ? 'Assinatura cadastrada' : 'Assinatura atualizada');
      },
      error: (err: unknown) => {
        this.salvando.set(false);
        this.notify.httpError(err, signatureErrorMessage(err, 'Não foi possível salvar a assinatura.'), 'Assinatura não salva');
      },
    });
  }

  async excluir(): Promise<void> {
    if (!this.existente() || !(await this.confirm.confirmDelete('sua assinatura'))) return;
    this.service.remove().subscribe({
      next: () => {
        this.aplicar(null);
        this.tentouSalvar.set(false);
        this.avisoImagem.set(null);
        this.notify.success('Os próximos documentos saem sem assinatura.', 'Assinatura removida');
      },
      error: (err: unknown) => this.notify.httpError(err, signatureErrorMessage(err, 'Não foi possível remover a assinatura.')),
    });
  }

  alterarNaoPerguntar(valor: boolean): void {
    const anterior = this.naoPerguntar();
    this.naoPerguntar.set(valor);
    this.service.setSkipConfirmation(valor).subscribe({
      error: (err: unknown) => {
        this.naoPerguntar.set(anterior);
        this.notify.httpError(err, 'Não foi possível salvar a preferência.');
      },
    });
  }
}
