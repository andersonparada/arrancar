import { describe, expect, it } from 'vitest';
import { juntar, solicitudDeOrigenes, tituloDeOrigenes, tituloParaRubro } from './origenes';

describe('cuentas y conceptos de un rubro', () => {
  it('el botón no nombra lo que la cuenta no tiene', () => {
    expect(tituloDeOrigenes(true, true)).toBe('Cuentas y conceptos');
    expect(tituloDeOrigenes(false, true)).toBe('Conceptos de gasto');
    expect(tituloDeOrigenes(false, false)).toBeNull();
  });

  it('un ingreso sin Contabilidad no ofrece conceptos de gasto', () => {
    const sinContabilidad = { cuentas: false, conceptos: true };

    expect(tituloParaRubro('ingreso', sinContabilidad)).toBeNull();
    expect(tituloParaRubro('compra', { cuentas: true, conceptos: true })).toBe('Conceptos de gasto');
    expect(tituloParaRubro('gasto', sinContabilidad)).toBe('Conceptos de gasto');
    expect(tituloParaRubro('solo_dinero', sinContabilidad)).toBeNull();
  });

  it('lo ya ligado se sigue ofreciendo aunque ya no se pueda elegir', () => {
    expect(juntar([{ id: '1', texto: 'B' }], [{ id: '2', texto: 'A' }]).map((o) => o.id)).toEqual(['2', '1']);
  });

  it('solo manda la lista que el rubro admite', () => {
    const solicitud = solicitudDeOrigenes({ cuentas: false, conceptos: true }, { cuentas: [], conceptos: ['c'] }, ' ');

    expect(solicitud).toEqual({ conceptoIds: ['c'], motivo: null });
  });
});
