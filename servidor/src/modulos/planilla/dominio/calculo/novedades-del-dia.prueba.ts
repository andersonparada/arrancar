import { describe, expect, it } from 'vitest';
import {
  CONDICION_DE_JORNAL,
  SEMANA,
  asignadoDe,
  entradaDeJornalero,
  montoDe,
  novedadDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import type { NovedadDeCalculo, TramoDeCalculo } from './entrada.js';

/** Los casos de `docs/modulos/diseno-dia-de-la-cuadrilla.md` §17 que son del motor de PL-DIA-1. */
const semanaConJornal = (salarioBase: number): TramoDeCalculo[] => [
  tramoDe(SEMANA, { ...CONDICION_DE_JORNAL, salarioBase }, [asignadoDe('jornal')]),
];

const horasOrdinarias = (cambios: Partial<NovedadDeCalculo> & { fecha: string }) =>
  novedadDe({ clase: 'horas_ordinarias', conceptoId: 'hora_ordinaria', cantidad: '8.00', ...cambios });

const horasExtra = (cambios: Partial<NovedadDeCalculo> & { fecha: string }) =>
  novedadDe({ clase: 'horas', conceptoId: 'horas_extra', cantidad: '2.00', ...cambios });

const tarea = (cambios: Partial<NovedadDeCalculo> & { fecha: string }) =>
  novedadDe({ clase: 'unidades', conceptoId: 'destajo', ...cambios });

const LUNES = '2026-03-02';
const DIAS = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07'];

/** Estas pruebas miden lo que paga cada labor: el piso del jornal se prueba en `complementos.prueba.ts`. */
const soloLasLabores = (cambios: Parameters<typeof entradaDeJornalero>[0]) => {
  const entrada = entradaDeJornalero(cambios);
  return { ...entrada, configuracion: { ...entrada.configuracion, pisoDelJornal: false } };
};

const reciboDeLaSemana = (novedades: NovedadDeCalculo[], salarioBase = 13_000) =>
  reciboDe(soloLasLabores({ tramos: semanaConJornal(salarioBase), novedades }));

describe('motor: lo que nace de El día de la cuadrilla (PL-DIA-1)', () => {
  it('caso 5: 10 h a Q16 son 8 ordinarias (Q128.00) y 2 extra con recargo (Q48.00)', () => {
    // Con jornal de Q120 la hora del jornal (Q15.00) no pasa de la de la labor: ver `piso-de-la-hora-extra.prueba.ts`.
    const recibo = reciboDeLaSemana(
      [horasOrdinarias({ fecha: LUNES, precio: '16.0000' }), horasExtra({ fecha: LUNES, precio: '16.0000' })],
      12_000,
    );

    expect(montoDe(recibo, 'HORA_ORD')).toBe(12_800);
    expect(montoDe(recibo, 'HORAS_EXTRA')).toBe(4_800);
    expect(recibo.diasLaborados).toBe('1.00');
  });

  it('caso 6: jornal de Q130 y 2 h de más son Q178.75', () => {
    const recibo = reciboDeLaSemana([novedadDe({ fecha: LUNES }), horasExtra({ fecha: LUNES })]);

    expect(montoDe(recibo, 'JORNAL')).toBe(13_000);
    expect(montoDe(recibo, 'HORAS_EXTRA')).toBe(4_875);
  });

  it('caso 7: medio jornal de Q120, 3 tareas a Q25 y 2 h a Q16 son Q167.00 y un solo día', () => {
    const recibo = reciboDeLaSemana(
      [
        novedadDe({ fecha: LUNES, cantidad: '0.50' }),
        tarea({ fecha: LUNES, cantidad: '3.00', precio: '25.0000', parteDelDia: '0.2500' }),
        horasOrdinarias({ fecha: LUNES, cantidad: '2.00', precio: '16.0000', parteDelDia: '0.2500' }),
      ],
      12_000,
    );

    expect([montoDe(recibo, 'JORNAL'), montoDe(recibo, 'DESTAJO'), montoDe(recibo, 'HORA_ORD')]).toEqual([
      6_000, 7_500, 3_200,
    ]);
    expect(recibo.diasLaborados).toBe('1.00');
  });

  it('caso 13: el corte sube de Q10 a Q12 el jueves; lo de lunes a miércoles se queda en Q10', () => {
    const cortes = DIAS.map((fecha, i) =>
      tarea({ fecha, cantidad: '8.00', precio: i < 3 ? '10.0000' : '12.0000', parteDelDia: '1.0000' }),
    );
    // Al recalcular, el precio del concepto ya es otro: manda el copiado en cada novedad.
    const tramos = [tramoDe(SEMANA, CONDICION_DE_JORNAL, [asignadoDe('destajo', { valor: '99.00' })])];
    const recibo = reciboDe(soloLasLabores({ tramos, novedades: cortes }));

    const lineas = recibo.lineas.filter(({ codigo }) => codigo === 'DESTAJO');
    expect(lineas.map(({ monto }) => monto)).toEqual([8_000, 8_000, 8_000, 9_600, 9_600, 9_600]);
    expect(lineas[0]?.valor).toBe('10.0000');
    expect(montoDe(recibo, 'SEPTIMO')).toBe(8_800);
  });

  it('caso 14: tres labores de un día al mismo jornal se pagan con una novedad de un día', () => {
    const recibo = reciboDeLaSemana([novedadDe({ fecha: LUNES, cantidad: '1.00' })]);

    expect(recibo.lineas.filter(({ codigo }) => codigo === 'JORNAL')).toHaveLength(1);
    expect(montoDe(recibo, 'JORNAL')).toBe(13_000);
    expect(recibo.diasLaborados).toBe('1.00');
  });
});

describe('motor: días trabajados y días que cuentan (PL-DIA §4.2)', () => {
  it('quien cobra solo por hora gana séptimo y bonificación, con la parte sacada de sus horas', () => {
    const recibo = reciboDeLaSemana(DIAS.map((fecha) => horasOrdinarias({ fecha, precio: '16.0000' })));

    expect(recibo.diasLaborados).toBe('6.00');
    expect(montoDe(recibo, 'SEPTIMO')).toBe(12_800);
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(5_833);
  });

  it('cinco de ocho horas son 0.625 de día, y las horas extra no suman', () => {
    const recibo = reciboDeLaSemana([
      horasOrdinarias({ fecha: LUNES, cantidad: '5.00' }),
      horasExtra({ fecha: LUNES }),
    ]);

    expect(recibo.diasLaborados).toBe('0.63');
    expect(montoDe(recibo, 'HORA_ORD')).toBe(8_125);
  });

  it('las partes de una fecha no pasan de un día, y lo que se suma al día aporta cero', () => {
    const recibo = reciboDeLaSemana([
      novedadDe({ fecha: LUNES }),
      tarea({ fecha: LUNES, cantidad: '2.00', precio: '10.0000', parteDelDia: '0.0000' }),
      tarea({ fecha: LUNES, id: 'otra', cantidad: '2.00', precio: '10.0000', parteDelDia: '1.0000' }),
    ]);

    expect(recibo.diasLaborados).toBe('1.00');
    expect(montoDe(recibo, 'DESTAJO')).toBe(4_000);
  });

  it('el día que cortó la empresa cuenta entero aunque se pague lo trabajado (caso 24: 6 días, no 5.5)', () => {
    const completos = DIAS.slice(0, 5).map((fecha) => novedadDe({ fecha }));
    const cortado = tarea({
      fecha: DIAS[5]!,
      cantidad: '2.00',
      precio: '31.5900',
      parteDelDia: '0.5000',
      parteGarantizada: '1.0000',
    });

    const recibo = reciboDeLaSemana([...completos, cortado], 12_636);

    expect(recibo.diasLaborados).toBe('6.00');
    expect(montoDe(recibo, 'DESTAJO')).toBe(6_318);
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(5_833);
  });

  it('sin labores, los campos nuevos en nulo no cambian ni un centavo', () => {
    const deSiempre = [...DIAS.slice(0, 5).map((fecha) => novedadDe({ fecha })), horasExtra({ fecha: LUNES })];
    const conNulos = deSiempre.map((novedad) => ({
      ...novedad,
      precio: null,
      parteDelDia: null,
      parteGarantizada: null,
    }));

    expect(reciboDeLaSemana(conNulos)).toEqual(reciboDeLaSemana(deSiempre));
  });
});
