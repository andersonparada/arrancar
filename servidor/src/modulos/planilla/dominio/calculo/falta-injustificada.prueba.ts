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
import type { CondicionDeCalculo, EntradaDeCalculo, NovedadDeCalculo } from './entrada.js';
import { fraccion } from './fraccion.js';
import { calcularRecibo } from './motor.js';
import { septimosPorCompletar } from './septimo-por-completar.js';
import { NADA_PAGADO, type YaPagado } from './ya-pagado.js';

/** SEP-1: jornal de Q128.00, semana de lunes 2 a domingo 8 de marzo de 2026. */
const JORNAL: CondicionDeCalculo = { ...CONDICION_DE_JORNAL, salarioBase: 12_800 };

const dia = (numero: number): string => `2026-03-${String(numero).padStart(2, '0')}`;
const vino = (...numeros: number[]): NovedadDeCalculo[] => numeros.map((n) => novedadDe({ fecha: dia(n) }));

const ausencia = (fecha: string, motivo = 'injustificada', cantidad = '1.00'): NovedadDeCalculo =>
  novedadDe({
    id: `aus-${fecha}-${motivo}`,
    fecha,
    clase: 'ausencia',
    motivoDeAusencia: motivo as NovedadDeCalculo['motivoDeAusencia'],
    conceptoId: null,
    cantidad,
  });

const tramoCon = (condicion: CondicionDeCalculo, rango = SEMANA) =>
  tramoDe(rango, condicion, [
    asignadoDe('jornal'),
    asignadoDe('destajo', { valor: '32.00' }),
    asignadoDe('hora_ordinaria'),
  ]);

interface Cambios extends Partial<EntradaDeCalculo> {
  condicion?: CondicionDeCalculo;
  modo?: 'proporcional' | 'se_pierde';
}

function entrada({ condicion = JORNAL, modo = 'se_pierde', ...cambios }: Cambios): EntradaDeCalculo {
  const base = entradaDeJornalero({ tramos: [tramoCon(condicion)], ...cambios });
  return { ...base, configuracion: { ...base.configuracion, septimoConFalta: modo } };
}

/** De lunes a viernes, con falta el sábado. */
const CON_FALTA = [...vino(2, 3, 4, 5, 6), ausencia(dia(7))];

const septimoDe = (cambios: Cambios): number => montoDe(reciboDe(entrada(cambios)), 'SEPTIMO');
const avisoDe = (cambios: Cambios, codigo: string) =>
  reciboDe(entrada(cambios)).avisos.find((aviso) => aviso.codigo === codigo);

describe('SEP-1: las cifras del dictamen', () => {
  it('en proporción (por omisión) paga Q746.67 y la bonificación de 5.83 días', () => {
    const recibo = reciboDe(entrada({ novedades: CON_FALTA, modo: 'proporcional' }));

    expect(montoDe(recibo, 'JORNAL') + montoDe(recibo, 'SEPTIMO')).toBe(74_667);
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(4_861);
    expect(recibo.avisos.map(({ codigo }) => codigo)).not.toContain('septimo_perdido_por_falta');
  });

  it('si se pierde paga Q640.00, la bonificación de 5 días y avisa la fecha y el monto', () => {
    const recibo = reciboDe(entrada({ novedades: CON_FALTA }));

    expect(montoDe(recibo, 'JORNAL') + montoDe(recibo, 'SEPTIMO')).toBe(64_000);
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(4_167);
    expect(recibo.avisos).toContainEqual({
      codigo: 'septimo_perdido_por_falta',
      detalle: dia(7),
      monto: '106.67',
    });
  });

  it.each(['proporcional', 'se_pierde'] as const)('quien entra el miércoles cobra Q85.33 de séptimo (%s)', (modo) => {
    const base = entrada({ novedades: vino(4, 5, 6, 7), modo });
    const trabajador = { ...base.trabajador, inicioDeLaRelacion: dia(4) };
    const tramos = [tramoCon(JORNAL, { desde: dia(4), hasta: dia(8) })];

    expect(montoDe(reciboDe({ ...base, trabajador, tramos }), 'SEPTIMO')).toBe(8_533);
  });

  it('quien se va el miércoles cobra su parte: los días después de la salida no son faltas', () => {
    const tramos = [tramoCon(JORNAL, { desde: SEMANA.desde, hasta: dia(4) })];
    const base = entrada({ tramos, novedades: [...vino(2, 3, 4), ausencia(dia(5))] });
    const trabajador = { ...base.trabajador, finDeLaRelacion: dia(4) };

    expect(montoDe(reciboDe({ ...base, trabajador }), 'SEPTIMO')).toBe(6_400);
  });
});

describe('SEP-1: lo que no quita el séptimo', () => {
  const PROPORCIONAL_DE_CINCO = 10_667;

  it('un día sin anotar nunca es una falta', () => {
    expect(septimoDe({ novedades: vino(2, 3, 4, 5, 6) })).toBe(PROPORCIONAL_DE_CINCO);
  });

  it.each(['permiso_sin_goce', 'suspension_sin_cobertura_igss', 'suspension_igss'])('%s: igual que hoy', (motivo) => {
    const novedades = [...vino(2, 3, 4, 5, 6), ausencia(dia(7), motivo)];

    expect(septimoDe({ novedades })).toBe(septimoDe({ novedades, modo: 'proporcional' }));
    expect(septimoDe({ novedades })).toBeGreaterThan(0);
  });

  it('el permiso con goce acredita y paga el séptimo completo', () => {
    const novedades = [...vino(2, 3, 4, 5, 6), ausencia(dia(7), 'permiso_con_goce')];

    expect(septimoDe({ novedades })).toBe(12_800);
  });

  it('el asueto no es falta aunque se anote', () => {
    const asuetos = [{ fecha: dia(7), nombre: 'Asueto', medioDia: false, aplicaA: 'todos', origen: 'ley' }] as const;

    expect(septimoDe({ novedades: CON_FALTA, asuetos: [...asuetos] })).toBeGreaterThan(0);
  });

  it('las vacaciones no son falta', () => {
    const goces = new Map([[dia(7), fraccion(12_800)]]);

    expect(septimoDe({ novedades: CON_FALTA, goces })).toBeGreaterThan(0);
  });

  it('medio día de falta, ni la de un día en que también trabajó', () => {
    const medio = [...vino(2, 3, 4, 5, 6), ausencia(dia(7), 'injustificada', '0.50')];
    const conTrabajo = [...vino(2, 3, 4, 5, 6), ausencia(dia(6))];

    expect(septimoDe({ novedades: medio })).toBe(PROPORCIONAL_DE_CINCO);
    expect(septimoDe({ novedades: conTrabajo })).toBe(PROPORCIONAL_DE_CINCO);
  });

  it('la falta anotada en el día de descanso', () => {
    expect(septimoDe({ novedades: [...vino(2, 3, 4, 5, 6, 7), ausencia(dia(8))] })).toBe(12_800);
  });
});

describe('SEP-1: a quién se le quita', () => {
  it('por hora, igual que a jornal', () => {
    const condicion: CondicionDeCalculo = { ...JORNAL, unidadDelSalario: 'hora', salarioBase: 1_600 };
    const horas = [2, 3, 4, 5, 6].map((n) =>
      novedadDe({ fecha: dia(n), clase: 'horas_ordinarias', conceptoId: 'hora_ordinaria', cantidad: '8.00' }),
    );

    expect(septimoDe({ condicion, novedades: [...horas, ausencia(dia(7))] })).toBe(0);
    expect(septimoDe({ condicion, novedades: horas })).toBe(10_667);
  });

  const tareas = (...numeros: number[]) =>
    numeros.map((n) => novedadDe({ fecha: dia(n), clase: 'unidades', conceptoId: 'destajo', cantidad: '4' }));

  it('al destajo nunca: la sexta parte', () => {
    const condicion: CondicionDeCalculo = {
      ...JORNAL,
      tipoDePago: 'destajo',
      salarioBase: null,
      unidadDelSalario: null,
    };

    expect(septimoDe({ condicion, novedades: [...tareas(2, 3, 4, 5, 6), ausencia(dia(7))] })).toBe(10_667);
  });

  it('en el mixto solo la parte de jornal: queda la sexta parte del destajo', () => {
    const condicion: CondicionDeCalculo = { ...JORNAL, tipoDePago: 'mixto' };
    const novedades = [...vino(2, 3), ...tareas(4, 5, 6), ausencia(dia(7))];

    expect(septimoDe({ condicion, novedades })).toBe(6_400);
    expect(septimoDe({ condicion, novedades, modo: 'proporcional' })).toBe(10_667);
  });

  it('a jornal con tareas en la semana queda la sexta parte de las tareas', () => {
    const novedades = [...tareas(2, 3, 4), ...vino(5, 6), ausencia(dia(7))];
    const recibo = reciboDe(entrada({ novedades }));

    expect(montoDe(recibo, 'SEPTIMO')).toBe(6_400);
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBeGreaterThan(
      montoDe(reciboDe(entrada({ novedades: [...vino(2, 3, 4, 5, 6), ausencia(dia(7))] })), 'BONIF_INCENTIVO'),
    );
  });

  it('a jornal con la semana entera en tareas no se le quita nada', () => {
    const novedades = [...tareas(2, 3, 4, 5, 6), ausencia(dia(7))];

    expect(septimoDe({ novedades })).toBe(10_667);
  });

  it('si pasa de destajo a jornal a media semana conserva la sexta parte del destajo', () => {
    const destajo: CondicionDeCalculo = { ...JORNAL, tipoDePago: 'destajo', salarioBase: null, unidadDelSalario: null };
    const tramos = [
      tramoCon(destajo, { desde: SEMANA.desde, hasta: dia(4) }),
      tramoCon(JORNAL, { desde: dia(5), hasta: SEMANA.hasta }),
    ];

    expect(septimoDe({ tramos, novedades: [...tareas(2, 3, 4), ...vino(5, 6), ausencia(dia(7))] })).toBe(6_400);
  });

  it('una falta de varios días se cuenta desde su primera fecha', () => {
    const novedades = [...vino(2, 3, 4, 5), ausencia(dia(6), 'injustificada', '2.00')];

    expect(avisoDe({ novedades }, 'septimo_perdido_por_falta')?.detalle).toBe(dia(6));
  });
});

/** Lo que la ordinaria aprobada ya había tomado y pagado. */
const pagado = (novedades: NovedadDeCalculo[], septimo?: number): YaPagado => ({
  ...NADA_PAGADO,
  novedades,
  septimo: septimo === undefined ? new Map() : new Map([[SEMANA.desde, { monto: septimo, laborados: '5.00' }]]),
});

describe('SEP-1: semanas partidas, complementarias y vacaciones', () => {
  it('la falta del tramo de la semana que ya pagó otra planilla quita el séptimo donde la semana termina', () => {
    const periodo = { desde: dia(5), hasta: dia(8) };
    const cambios = {
      periodo,
      tramos: [tramoCon(JORNAL, periodo)],
      novedades: vino(5, 6, 7),
      novedadesPrevias: [...vino(3, 4), ausencia(dia(2))],
    };

    expect(septimoDe(cambios)).toBe(0);
    expect(septimoDe({ ...cambios, modo: 'proporcional' })).toBe(10_667);
  });

  it('la complementaria que anota tarde la falta no quita lo pagado: avisa', () => {
    const resultado = calcularRecibo(
      entrada({
        complementaria: true,
        novedades: [ausencia(dia(7))],
        yaPagado: pagado(vino(2, 3, 4, 5, 6), 10_667),
      }),
    );

    expect(resultado).toEqual({
      hayRecibo: false,
      aviso: { codigo: 'falta_con_septimo_ya_pagado', detalle: dia(7) },
    });
  });

  it('justificada después, la complementaria completa el séptimo que se perdió', () => {
    const recibo = reciboDe(
      entrada({
        complementaria: true,
        novedades: [ausencia(dia(7), 'permiso_sin_goce')],
        yaPagado: pagado(CON_FALTA),
      }),
    );

    expect(montoDe(recibo, 'SEPTIMO')).toBe(10_667);
  });

  it('anulada la falta, la complementaria completa el séptimo', () => {
    const recibo = reciboDe(entrada({ complementaria: true, yaPagado: pagado(vino(2, 3, 4, 5, 6)) }));

    expect(montoDe(recibo, 'SEPTIMO')).toBe(10_667);
  });

  it('el resto del séptimo con vacaciones tampoco se paga en una semana con falta', () => {
    const base = {
      complementaria: true,
      goces: new Map([[dia(6), fraccion(12_800)]]),
      yaPagado: pagado(vino(2, 3, 4, 5), 8_533),
      novedades: [ausencia(dia(7))],
    };

    expect(septimosPorCompletar(entrada(base), [dia(6)])).toEqual([]);
    expect(septimosPorCompletar(entrada({ ...base, modo: 'proporcional' }), [dia(6)])).toHaveLength(1);
  });
});
