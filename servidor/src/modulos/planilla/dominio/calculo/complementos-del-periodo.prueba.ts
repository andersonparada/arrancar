import { describe, expect, it } from 'vitest';
import { DIAS, LUNES, MINIMO_2026, dia, entradaDelCaso, jornalDe, tarea, type Caso } from './complementos.soporte.js';
import { codigosDeAviso, montoDe, reciboDe } from './entrada-de-ejemplo.soporte.js';
import { NADA_PAGADO } from './ya-pagado.js';

/** Los complementos en el promedio del asueto, en planillas vecinas y en la complementaria (PL-DIA-2a). */
const SEGUNDA = { desde: '2026-03-09', hasta: '2026-03-15' };

const ASUETO = {
  fecha: '2026-03-10',
  nombre: 'Asueto de prueba',
  medioDia: false,
  aplicaA: 'todos' as const,
  origen: 'ley' as const,
};

describe('motor: el promedio del asueto con parte garantizada (caso 24)', () => {
  const cortada = (ganado: string) =>
    tarea(ganado, { fecha: DIAS[5]!, parteDelDia: '0.5000', parteGarantizada: '1.0000' });

  const asueto = (caso: Caso) =>
    montoDe(
      reciboDe(
        entradaDelCaso({
          ...caso,
          novedades: [],
          cambios: { periodo: SEGUNDA, asuetos: [ASUETO], novedadesPrevias: caso.novedades },
        }),
      ),
      'ASUETO',
    );

  it('a destajo: cinco días a Q126.36 y uno cortado que ganó Q63.18 dan un promedio de Q126.36', () => {
    const completos = DIAS.slice(0, 5).map((fecha) => tarea('126.3600', { fecha }));

    expect(asueto({ novedades: [...completos, cortada('63.1800')] })).toBe(12_636);
  });

  it('suma el tiempo perdido antes de dividir: ni con los complementos apagados baja el promedio', () => {
    const completos = DIAS.slice(0, 5).map((fecha) => tarea('126.3600', { fecha }));
    const reglas = { complementoAlMinimo: 'apagado' as const, pisoDelJornal: false };

    expect(asueto({ novedades: [...completos, cortada('63.1800')], reglas })).toBe(12_636);
  });

  it('con jornal de Q126.36 y un día cortado, el promedio tampoco baja', () => {
    const completos = DIAS.slice(0, 5).map((fecha) => dia({ fecha }));
    const condicion = jornalDe(12_636);

    expect(asueto({ condicion, novedades: [...completos, cortada('63.1800')] })).toBe(12_636);
  });

  it('el precio copiado en las novedades previas manda sobre el pactado de hoy (Q99)', () => {
    const completos = DIAS.map((fecha) => tarea('130.0000', { fecha }));

    expect(asueto({ novedades: completos })).toBe(13_000);
  });
});

describe('motor: complementaria con complementos (caso 15)', () => {
  const originales = DIAS.map((fecha, i) =>
    tarea(i === 0 ? '80.0000' : '150.0000', { fecha, minimoDiario: MINIMO_2026 }),
  );

  const yaPagado = {
    ...NADA_PAGADO,
    novedades: originales,
    septimo: new Map([['2026-03-02', { monto: 14_487, laborados: '6.00' }]]),
    complementos: new Map([[LUNES, { minimo: 3_921, jornal: 0, perdidoMinimo: 0, perdidoJornal: 0 }]]),
  };

  const olvidada = (cambios: Partial<Parameters<typeof tarea>[1]> = {}) =>
    reciboDe(
      entradaDelCaso({
        novedades: [tarea('20.0000', { fecha: LUNES, id: 'olvidada', minimoDiario: MINIMO_2026, ...cambios })],
        cambios: { complementaria: true, yaPagado },
      }),
    );

  it('paga Q20.00 más Q3.33 de séptimo, no descuenta el complemento ya pagado y lo avisa', () => {
    const recibo = olvidada();

    expect([montoDe(recibo, 'DESTAJO'), montoDe(recibo, 'SEPTIMO'), montoDe(recibo, 'COMPL_MINIMO')]).toEqual([
      2_000, 333, 0,
    ]);
    expect(recibo.devengado).toBe(2_333);
    expect(recibo.avisos).toContainEqual({ codigo: 'complemento_ya_pagado', detalle: LUNES, monto: '39.21' });
  });

  it('una tarea con parte garantizada en un día ya contado no vuelve a contar el día ni la bonificación', () => {
    const recibo = olvidada({ parteDelDia: '0.5000', parteGarantizada: '1.0000' });

    expect([recibo.diasLaborados, recibo.diasPagados]).toEqual(['0.00', '0.00']);
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(0);
    expect(codigosDeAviso(recibo)).not.toContain('salario_bajo_el_minimo');
  });

  it('si el día olvidado nunca se pagó, lleva su complemento completo', () => {
    const recibo = reciboDe(
      entradaDelCaso({
        novedades: [tarea('20.0000', { fecha: '2026-03-08', minimoDiario: MINIMO_2026 })],
        cambios: { complementaria: true, yaPagado },
      }),
    );

    expect(montoDe(recibo, 'COMPL_MINIMO')).toBe(9_921);
    expect(recibo.diasLaborados).toBe('1.00');
  });

  it('el precio copiado de lo ya tomado manda en la complementaria aunque el pactado de hoy sea otro', () => {
    const recibo = olvidada();

    expect(montoDe(recibo, 'DESTAJO')).toBe(2_000);
    expect(montoDe(recibo, 'SEPTIMO')).toBe(333);
  });
});
