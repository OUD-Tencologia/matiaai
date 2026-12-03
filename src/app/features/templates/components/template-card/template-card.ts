import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { Card } from '@shared/ui/card/card';
import { DocumentTemplate, LAYOUT_LABELS } from '../../data/document-template.models';
import { LetterheadPreview } from '../letterhead-preview/letterhead-preview';

export type TemplateAction = 'preview' | 'edit' | 'rename' | 'duplicate' | 'default' | 'delete';

/** Card de um template: miniatura, nome, etiqueta "Padrão" e ações. */
@Component({
  selector: 'app-template-card',
  imports: [DatePipe, Badge, Button, Card, LetterheadPreview],
  templateUrl: './template-card.html',
  styleUrl: './template-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TemplateCard {
  readonly template = input.required<DocumentTemplate>();
  readonly busy = input(false);
  readonly action = output<TemplateAction>();

  protected readonly origem = computed(() => {
    const t = this.template();
    return t.source === 'builder' && t.builder_data ? `Criado na MATIA · ${LAYOUT_LABELS[t.builder_data.layout]}` : 'Arquivo enviado';
  });
}
