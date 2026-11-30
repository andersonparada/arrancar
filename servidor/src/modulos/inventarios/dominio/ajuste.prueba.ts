import { describe, expect, it } from 'vitest';
import {
  exigirOtroAprobador,
  exigirPorAprobar,
  revisarLineaDeAjuste,
  revisarLineasDeAjuste,
  type LineaDeAjusteEscrita,
} from './ajuste.js';
import { AjusteInvalido, AjusteNoPorAprobar, AprobarLoPropio } from './errores-de-ajuste.js';

const linea = (cambios: Partial<LineaDeAjusteEscrita> = {}): LineaDeAjusteEscrita => ({
  articuloId: 'a1',
  loteId: null,
  cantidad: -50_000n,
  causa: 'sin_causa_exceptuada',
  movimientoDeOrigenId: null,
  soporteNumero: null,
  costoManual: null,
  observacion: null,
  ...cambios,
});

describe('revisarLineaDeAjuste', () => {
  it('acepta un faltante y un sobrante con la causa de su signo', () => {
    expect(() => revisarLineaDeAjuste(linea())).not.toThrow();
    expect(() => revisarLineaDeAjuste(linea({ cantidad: 10_000n, causa: 'sobrante' }))).not.toThrow();
  });

  it('rechaza la cantidad cero', () => {
    expect(() => revisarLineaDeAjuste(linea({ cantidad: 0n }))).toThrow(AjusteInvalido);
  });

  it('rechaza un sobrante con causa de faltante y un faltante con causa de sobrante', () => {
    expect(() => revisarLineaDeAjuste(linea({ cantidad: 10_000n, causa: 'robo_o_hurto' }))).toThrow(AjusteInvalido);
    expect(() => revisarLineaDeAjuste(linea({ causa: 'sobrante' }))).toThrow(AjusteInvalido);
  });

  it('sin causa propia de merma normal (P-3 a): esa causa no existe', () => {
    expect(() => revisarLineaDeAjuste(linea({ causa: 'merma_normal' as never }))).toThrow(AjusteInvalido);
  });

  it('el error de registro es un sobrante que siempre se refiere a una salida', () => {
    const error = linea({ cantidad: 10_000n, causa: 'error_de_registro', movimientoDeOrigenId: 'm1' });

    expect(() => revisarLineaDeAjuste(error)).not.toThrow();
    expect(() => revisarLineaDeAjuste({ ...error, movimientoDeOrigenId: null })).toThrow(AjusteInvalido);
    expect(() => revisarLineaDeAjuste(linea({ movimientoDeOrigenId: 'm1' }))).toThrow(AjusteInvalido);
  });

  it('el costo escrito solo vale en un sobrante y no es negativo', () => {
    expect(() => revisarLineaDeAjuste(linea({ costoManual: 100n }))).toThrow(AjusteInvalido);
    const sobrante = linea({ cantidad: 10_000n, causa: 'sobrante' });
    expect(() => revisarLineaDeAjuste({ ...sobrante, costoManual: 100n })).not.toThrow();
    expect(() => revisarLineaDeAjuste({ ...sobrante, costoManual: -1n })).toThrow(AjusteInvalido);
  });

  it('recorta los textos y avisa si el soporte es demasiado largo', () => {
    expect(revisarLineaDeAjuste(linea({ soporteNumero: '  Acta 5 ' })).soporteNumero).toBe('Acta 5');
    expect(() => revisarLineaDeAjuste(linea({ soporteNumero: 'x'.repeat(61) }))).toThrow();
  });
});

describe('revisarLineasDeAjuste', () => {
  it('pide al menos una línea y no más de 200', () => {
    expect(() => revisarLineasDeAjuste([])).toThrow(AjusteInvalido);
    expect(() => revisarLineasDeAjuste(Array.from({ length: 201 }, () => linea()))).toThrow(AjusteInvalido);
    expect(revisarLineasDeAjuste([linea()])).toHaveLength(1);
  });
});

describe('estado y segregación de funciones', () => {
  it('solo un ajuste por aprobar se aprueba o rechaza', () => {
    expect(() => exigirPorAprobar('por_aprobar')).not.toThrow();
    for (const estado of ['aprobado', 'rechazado', 'anulado'] as const) {
      expect(() => exigirPorAprobar(estado)).toThrow(AjusteNoPorAprobar);
    }
  });

  it('quien registró no aprueba, salvo que la empresa lo permita', () => {
    expect(() => exigirOtroAprobador({ creadoPor: 'u1', aprobador: 'u1', permitido: false })).toThrow(AprobarLoPropio);
    expect(() => exigirOtroAprobador({ creadoPor: 'u1', aprobador: 'u2', permitido: false })).not.toThrow();
    expect(() => exigirOtroAprobador({ creadoPor: 'u1', aprobador: 'u1', permitido: true })).not.toThrow();
  });
});
