import { LlmConfigModel } from './llm-config.models';
import { modeloDaVoz } from './llm-roles';

const m = (id: string, provider: LlmConfigModel['provider'], padrao = false, ativo = true) =>
  ({ id, provider, padrao, ativo }) as LlmConfigModel;

describe('modeloDaVoz', () => {
  it('usa o padrão quando ele é OpenAI ou Gemini (uma chave para tudo)', () => {
    expect(modeloDaVoz([m('g', 'gemini'), m('o', 'openai', true)])?.id).toBe('o');
  });

  it('padrão Claude: usa o primeiro OpenAI/Gemini ativo', () => {
    expect(modeloDaVoz([m('c', 'anthropic', true), m('x', 'openai', false, false), m('o', 'openai')])?.id).toBe('o');
  });

  it('sem OpenAI/Gemini ativo: nenhum', () => {
    expect(modeloDaVoz([m('c', 'anthropic', true)])).toBeNull();
  });
});
