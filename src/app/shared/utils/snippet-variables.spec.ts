import { applySnippetVariables, dataPorExtenso, usedSnippetVariables } from './snippet-variables';

describe('snippet-variables', () => {
  const HOJE = new Date(2026, 11, 3, 12);

  it('substitui {data}, {cidade}, {nome} e {oab}', () => {
    const r = applySnippetVariables('{cidade}, {data}.\n{nome} – OAB {oab}', { nome: 'Ana Souza', cidade: 'Cuiabá', oab: '0215876/SP', data: HOJE });
    expect(r).toBe('Cuiabá, 3 de dezembro de 2026.\nAna Souza – OAB 0215876/SP');
  });

  it('variável sem valor fica como está; maiúsculas também valem', () => {
    expect(applySnippetVariables('{NOME} em {cidade}', { nome: 'Ana', cidade: '  ' })).toBe('Ana em {cidade}');
  });

  it('não mexe em outras chaves nem em colchetes', () => {
    expect(applySnippetVariables('{processo} [nome]', { nome: 'Ana' })).toBe('{processo} [nome]');
  });

  it('data por extenso e variáveis usadas', () => {
    expect(dataPorExtenso(HOJE)).toBe('3 de dezembro de 2026');
    expect(usedSnippetVariables('{nome} {oab} {nome} {x}')).toEqual(['nome', 'oab']);
  });
});
