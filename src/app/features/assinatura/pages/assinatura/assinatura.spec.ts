import { ConfirmationService, MessageService } from 'primeng/api';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ConfirmService } from '@core/confirm/confirm.service';
import { Signature } from '../../data/signature.models';
import { SignatureService } from '../../data/signature.service';
import { Assinatura } from './assinatura';

const SALVA: Signature = {
  id: 's1',
  display_name: 'Ana Souza',
  qualification: 'Advogada',
  oab_number: '215876',
  oab_uf: 'SP',
  city: 'Cuiabá',
  closing_text: null,
  image_url: 'http://minio/assinatura.png',
  formatted_line: 'Advogada - OAB nº 215876/SP',
  warnings: [],
};

describe('Assinatura (página)', () => {
  let service: jasmine.SpyObj<SignatureService>;
  let confirm: jasmine.SpyObj<ConfirmService>;

  const setup = async (existente: Signature | null) => {
    service = jasmine.createSpyObj('SignatureService', ['get', 'save', 'removeImage', 'remove', 'skipConfirmation', 'setSkipConfirmation']);
    service.get.and.returnValue(of(existente));
    service.save.and.returnValue(of(SALVA));
    service.removeImage.and.returnValue(of({ ...SALVA, image_url: null }));
    service.remove.and.returnValue(of(undefined));
    service.skipConfirmation.and.returnValue(of(false));
    service.setSkipConfirmation.and.returnValue(of(true));
    confirm = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);
    confirm.confirmDelete.and.resolveTo(true);
    await TestBed.configureTestingModule({
      imports: [Assinatura],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: SignatureService, useValue: service },
        { provide: ConfirmService, useValue: confirm },
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();
    const f = TestBed.createComponent(Assinatura);
    f.detectChanges();
    return { f, c: f.componentInstance, el: f.nativeElement as HTMLElement };
  };

  it('sem assinatura: valida nome, OAB e UF; não salva enquanto inválido', async () => {
    const { c } = await setup(null);
    c.salvar();
    expect(service.save).not.toHaveBeenCalled();
    expect(c.erros().display_name).toBeTruthy();
    c.campo('display_name', 'Ana Souza');
    c.campo('oab_number', '12345678');
    expect(c.erros().oab_number).toContain('1 a 7');
    c.campo('oab_number', '12.345-a');
    expect(c.erros().oab_number).toBeUndefined();
    expect(c.valido()).toBeFalse(); // falta UF
    c.campo('oab_uf', 'MT');
    expect(c.valido()).toBeTrue();
  });

  it('salvar envia os campos normalizados (OAB sem pontuação, vazios como null)', async () => {
    const { c } = await setup(null);
    c.campo('display_name', '  Ana   Souza ');
    c.campo('oab_number', '215.876');
    c.campo('oab_uf', 'SP');
    c.salvar();
    expect(service.save).toHaveBeenCalledWith(
      { display_name: 'Ana Souza', qualification: 'Advogado', oab_number: '215876', oab_uf: 'SP', city: null, closing_text: null },
      null,
    );
    expect(c.existente()?.id).toBe('s1');
  });

  it('carrega a assinatura existente e mostra a pré-visualização com a linha formatada', async () => {
    const { c, f, el } = await setup(SALVA);
    expect(c.dados().display_name).toBe('Ana Souza');
    f.detectChanges();
    const preview = el.querySelector('app-signature-preview')!.textContent!;
    expect(preview).toContain('Ana Souza');
    expect(preview).toContain('Advogada - OAB nº 215876/SP');
    expect(preview).toContain('Cuiabá,');
    expect(el.querySelector('app-signature-preview img')).toBeTruthy();
  });

  it('aviso de fundo colorido depois de salvar', async () => {
    const { c } = await setup(SALVA);
    service.save.and.returnValue(of({ ...SALVA, warnings: ['IMAGE_BACKGROUND_NOT_WHITE'] }));
    c.salvar();
    expect(c.avisoImagem()).toContain('fundo colorido');
  });

  it('imagem: rejeita tipo e tamanho no navegador; remover chama a API', async () => {
    const { c } = await setup(SALVA);
    const escolher = (file: File) => (c as any).escolherImagem({ target: { files: [file], value: '' } });
    escolher(new File(['x'], 'a.gif', { type: 'image/gif' }));
    expect(c.erroImagem()).toContain('PNG ou JPG');
    escolher(new File([new Uint8Array(1024 * 1024 + 1)], 'a.png', { type: 'image/png' }));
    expect(c.erroImagem()).toContain('1 MB');
    await (c as any).tirarImagem();
    expect(service.removeImage).toHaveBeenCalled();
    expect(c.imagemUrl()).toBeNull();
  });

  it('remover a assinatura pede confirmação e limpa o formulário', async () => {
    const { c } = await setup(SALVA);
    await c.excluir();
    expect(confirm.confirmDelete).toHaveBeenCalled();
    expect(service.remove).toHaveBeenCalled();
    expect(c.existente()).toBeNull();
    expect(c.dados().display_name).toBe('');
  });

  it('"não perguntar antes de gerar" grava a preferência', async () => {
    const { c } = await setup(SALVA);
    c.alterarNaoPerguntar(true);
    expect(service.setSkipConfirmation).toHaveBeenCalledWith(true);
    expect(c.naoPerguntar()).toBeTrue();
  });
});
