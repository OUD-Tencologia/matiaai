import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Button } from '@shared/ui/button/button';
import { SnippetItem } from '../../data/snippet-lookup.service';

/** Atalhos de peças como chips: clicar coloca o roteiro no campo de mensagem, sem enviar. */
@Component({
  selector: 'app-shortcut-chips',
  imports: [Button],
  templateUrl: './shortcut-chips.html',
  styleUrl: './shortcut-chips.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShortcutChips {
  readonly shortcuts = input<SnippetItem[]>([]);
  readonly label = input('Atalhos de peças');
  readonly pick = output<SnippetItem>();
}
