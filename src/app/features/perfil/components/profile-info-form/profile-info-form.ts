import { ChangeDetectionStrategy, Component, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { Button } from '@shared/ui/button/button';
import { Card } from '@shared/ui/card/card';
import { FormField } from '@shared/ui/form-field/form-field';
import { Spinner } from '@shared/ui/spinner/spinner';
import { UserProfile, UserProfileUpdate } from '../../data/user.models';

/** Formulário "Dados pessoais" do perfil. Edita uma cópia e só devolve ao salvar. */
@Component({
  selector: 'app-profile-info-form',
  imports: [FormsModule, InputTextModule, SelectModule, Button, Card, FormField, Spinner],
  templateUrl: './profile-info-form.html',
  styleUrl: './profile-info-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileInfoForm {
  readonly profile = input<UserProfile | null>(null);
  readonly companyName = input('Não informada');
  readonly saving = input(false);

  readonly save = output<UserProfileUpdate>();
  readonly cancel = output<void>();

  readonly areasJuridicas = ['Todas as áreas', 'Tributário', 'Trabalhista', 'Civil', 'Administrativo', 'Penal'];

  /** Cópia editável; volta ao valor de `profile` sempre que ele muda (ex.: Cancelar recarrega). */
  protected readonly form = linkedSignal(() => {
    const p = this.profile();
    return p ? { ...p } : null;
  });

  protected submit(): void {
    const p = this.form();
    if (!p) return;
    this.save.emit({
      nome: p.nome,
      email: p.email,
      telefone: p.telefone,
      area_juridica: p.area_juridica || undefined,
    });
  }
}
