import { dataBrParaIso, isoParaDataBr } from './user-options';

describe('conversão de datas (usuários)', () => {
  it('converte ISO (com ou sem hora) para DD/MM/AAAA', () => {
    expect(isoParaDataBr('2005-02-03')).toBe('03/02/2005');
    expect(isoParaDataBr('2005-02-03T00:00:00.000Z')).toBe('03/02/2005');
    expect(isoParaDataBr(null)).toBe('');
  });

  it('converte DD/MM/AAAA para ISO e deixa outros formatos intactos', () => {
    expect(dataBrParaIso('03/02/2005')).toBe('2005-02-03');
    expect(dataBrParaIso('2005-02-03')).toBe('2005-02-03');
    expect(dataBrParaIso('')).toBe('');
  });
});
