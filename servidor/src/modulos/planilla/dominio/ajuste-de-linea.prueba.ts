import { describe, expect, it } from 'vitest';
import { ajustarLinea, type LineaGuardada } from './ajuste-de-linea.js';
import { AjusteDeLineaInvalido, LineaNoAjustable, LineaNoEncontrada } from './errores-de-planilla.js';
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

  it('recuerda quién había pagado la línea, también al ajustarla otra vez', () => {
    const una = ajustarLinea(LINEAS, { lineaId: 'a', monto: 70_000, motivo: MOTIVO });
    const dos = ajustarLinea(una.lineas, { lineaId: 'a', monto: 60_000, motivo: MOTIVO });

    expect(una.ajustada.origenAntesDelAjuste).toBe(LINEAS[0]!.origen);
    expect(dos.ajustada.origenAntesDelAjuste).toBe(LINEAS[0]!.origen);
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

describe('los identificadores al recalcular', () => {
  it('no le da a un descuento el identificador de otro del mismo concepto que se conserva', () => {
    const deAnticipo = (id: string, descuento: string) =>
      linea(id, { conceptoId: 'anticipo', monto: 1_000, descuentoProgramadoId: descuento });
    const lineas = [linea('a', { monto: 55_000 }), deAnticipo('x', 'anticipo-1'), deAnticipo('y', 'vale-1')];

    const ajuste = ajustarLinea(lineas, { lineaId: 'x', monto: 500, motivo: MOTIVO }, (cambiadas) => ({
      // El ajustado se conserva; el otro sale calculado de nuevo, sin identificador.
      lineas: cambiadas.map((una) => {
        if (una.id !== 'y') return una;
        const { id: _id, motivoDeAjuste: _motivo, ...nueva } = una;
        return nueva;
      }),
      bajoElMinimo: false,
      avisosDeEmbargos: [],
      saldosDeDescuentos: new Map(),
    }));

    expect(ajuste.lineas.map(({ id }) => id)).toEqual(['a', 'x', 'y']);
  });
});

describe('las líneas que salen de un documento o de un cálculo (§37.17, punto 6)', () => {
  const fija = (naturaleza: LineaGuardada['naturaleza']) =>
    linea('f', { naturaleza, tipo: NATURALEZAS[naturaleza].tipo, monto: 30_000 });

  it.each([
    ['reintegro_de_descuento', 'Anule el reintegro'],
    ['condonacion_de_deuda', 'condonación registrada'],
    ['condonacion_aplicada', 'condonación registrada'],
    ['igss_laboral_asumida', 'Se calcula sola'],
  ] as const)('%s no se ajusta', (naturaleza, mensaje) => {
    const ajuste = () => ajustarLinea([...LINEAS, fija(naturaleza)], { lineaId: 'f', monto: 0, motivo: MOTIVO });

    expect(ajuste).toThrow(LineaNoAjustable);
    expect(ajuste).toThrow(mensaje);
  });

  it('las demás líneas del mismo recibo se siguen ajustando y la fija queda como estaba', () => {
    const ajuste = ajustarLinea([...LINEAS, fija('condonacion_aplicada')], {
      lineaId: 'a',
      monto: 70_000,
      motivo: MOTIVO,
    });

    expect(ajuste.lineas.find(({ id }) => id === 'f')?.monto).toBe(30_000);
  });
});

describe('ajustarLinea: tiempo perdido de un complemento', () => {
  const complemento = [linea('c', { monto: 7_636, origen: 'sistema', fecha: '2026-03-02', tiempoPerdido: 6_318 })];

  it.each([
    { monto: 1_000, perdido: 1_000 },
    { monto: 7_000, perdido: 6_318 },
    { monto: 0, perdido: null },
  ])('con la línea en $monto, el tiempo perdido es $perdido', ({ monto, perdido }) => {
    const ajuste = ajustarLinea(complemento, { lineaId: 'c', monto, motivo: MOTIVO });

    expect(ajuste.ajustada.tiempoPerdido).toBe(perdido);
  });
});
