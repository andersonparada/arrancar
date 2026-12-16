import { describe, expect, it } from 'vitest';
import { ajustarLinea, type LineaGuardada } from './ajuste-de-linea.js';
import { AjusteDeLineaInvalido, LineaNoEncontrada } from './errores-de-planilla.js';
import { NATURALEZAS } from './naturalezas.js';

const MOTIVO = 'Corrección de la asistencia';

const linea = (
  id: string,
  cambios: Partial<LineaGuardada>,
  naturaleza: 'salario_ordinario' | 'embargo_judicial' = 'salario_ordinario',
): LineaGuardada => ({
  id,
  conceptoId: `concepto-${id}`,
  codigo: id.toUpperCase(),
  claveDeSistema: null,
  tipo: NATURALEZAS[naturaleza].tipo,
  naturaleza,
  afectaciones: NATURALEZAS[naturaleza].afectaciones,
  cantidad: null,
  valor: null,
  base: null,
  monto: 0,
  origen: 'condicion' as const,
  novedadId: null,
  descuentoProgramadoId: null,
  semanaDesde: null,
  pendienteNoDescontado: 0,
  motivoDeAjuste: null,
  ...cambios,
});

const LINEAS = [linea('a', { monto: 55_000 }), linea('b', { monto: 10_000 }, 'embargo_judicial')];

describe('ajustarLinea', () => {
  it('cambia el monto, marca el origen y el motivo, y recalcula bases y totales en centavos', () => {
    const ajuste = ajustarLinea(LINEAS, { lineaId: 'a', monto: 70_000, motivo: MOTIVO });

    expect(ajuste.ajustada).toMatchObject({ monto: 70_000, origen: 'ajuste_manual', motivoDeAjuste: MOTIVO });
    expect(ajuste.totales).toMatchObject({ devengado: 70_000, descuentos: 10_000, neto: 60_000 });
    expect(ajuste.bases.ordinaria).toBe(70_000);
    expect(LINEAS[0]!.monto).toBe(55_000);
  });

  it('exige un motivo de 10 a 300 caracteres', () => {
    expect(() => ajustarLinea(LINEAS, { lineaId: 'a', monto: 1, motivo: 'corto' })).toThrow(AjusteDeLineaInvalido);
    expect(() => ajustarLinea(LINEAS, { lineaId: 'a', monto: 1, motivo: 'x'.repeat(301) })).toThrow(
      AjusteDeLineaInvalido,
    );
  });

  it.each([-1, 1.5, Number.NaN])('rechaza el monto %s', (monto) => {
    expect(() => ajustarLinea(LINEAS, { lineaId: 'a', monto, motivo: MOTIVO })).toThrow(AjusteDeLineaInvalido);
  });

  it('rechaza la línea que no es del recibo y el monto que no cambia nada', () => {
    expect(() => ajustarLinea(LINEAS, { lineaId: 'z', monto: 1, motivo: MOTIVO })).toThrow(LineaNoEncontrada);
    expect(() => ajustarLinea(LINEAS, { lineaId: 'a', monto: 55_000, motivo: MOTIVO })).toThrow(AjusteDeLineaInvalido);
  });

  it('no deja el neto negativo', () => {
    expect(() => ajustarLinea(LINEAS, { lineaId: 'a', monto: 5_000, motivo: MOTIVO })).toThrow(AjusteDeLineaInvalido);
  });
});
