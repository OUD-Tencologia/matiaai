import { ChangeDetectionStrategy, Component, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputMaskModule } from 'primeng/inputmask';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { Card } from '@shared/ui/card/card';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { FormField } from '@shared/ui/form-field/form-field';
import { ProfileData } from '../../data/profile.models';
import { ROLE_OPTIONS, ROLE_OPTIONS_SUPER_ADMIN, dataBrParaIso, isoParaDataBr } from '../../data/user-options';

/** Painel lateral com os detalhes e a edição do usuário selecionado. Edita uma cópia. */
@Component({
  selector: 'app-user-detail-panel',
  imports: [
    FormsModule,
    InputMaskModule,
    InputTextModule,
    SelectModule,
    ToggleSwitchModule,
    Avatar,
    Badge,
    Button,
    Card,
    EmptyState,
    FormField,
  ],
  templateUrl: './user-detail-panel.html',
  styleUrl: './user-detail-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserDetailPanel {
  readonly user = input<ProfileData | null>(null);
  readonly saving = input(false);

  /** Usuário editado, com a data de nascimento já em AAAA-MM-DD. */
  readonly save = output<ProfileData>();
  readonly removed = output<ProfileData>();

  protected readonly roleOptions = ROLE_OPTIONS;
  protected readonly roleOptionsSuperAdmin = ROLE_OPTIONS_SUPER_ADMIN;

  /** Cópia editável (data em DD/MM/AAAA para a máscara); reinicia quando outro usuário é selecionado. */
  protected readonly form = linkedSignal(() => {
    const u = this.user();
    return u ? { ...u, data_nascimento: isoParaDataBr(u.data_nascimento) } : null;
  });

  protected alternarStatus(ativo: boolean): void {
    this.form.update((u) => (u ? { ...u, status: ativo ? 'ativo' : 'inativo' } : u));
  }

  protected submit(): void {
    const u = this.form();
    if (u) this.save.emit({ ...u, data_nascimento: dataBrParaIso(u.data_nascimento) });
  }
}
