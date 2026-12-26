import { describe, expect, it } from 'vitest';
import { exigirElHorarioDelDia } from './horario-del-dia.js';
import type { FormaDelDia, PersonaDelDia, RenglonDeLaPersona } from './persona-del-dia.js';
import { horasCortasDe } from './dia-corto.js';
import { armarPlanDelDia, type ReglasDelPlan } from './plan-del-dia.js';

/** El día con horario corto de 4 horas (jornada de 8), los ejemplos del diseño §6.4. */
const REGLAS: ReglasDelPlan = {
  conceptos: { horasExtra: 'extra' },
  jornadaTotalMaxima: 1200,
  repartoDeUnidades: 'partes_iguales',
};

const FORMAS: Record<'dia' | 'hora' | 'destajo', FormaDelDia> = {
  dia: { id: 'd', labor: 'Corte', forma: 'dia', unidad: null, usaJornalDeLaPersona: true } as FormaDelDia,
  hora: { id: 'h', labor: 'Riego', forma: 'hora', unidad: null, usaJornalDeLaPersona: false } as FormaDelDia,
  destajo: { id: 't', labor: 'Tarea', forma: 'destajo', unidad: 'caja', usaJornalDeLaPersona: false } as FormaDelDia,
};

function renglon(como: keyof typeof FORMAS, cambios: Partial<RenglonDeLaPersona> = {}): RenglonDeLaPersona {
  const deLaForma = { ...FORMAS[como], conceptoId: como, seSumaAlDia: false, peligrosa: false };
  const precio = deLaForma.usaJornalDeLaPersona ? null : { id: 'p', precio: '16' };
  const base = { tarjeta: 0, deLaForma, precio, forma: como, seSumaAlDia: false };
  return { ...base, parte: null, horas: null, cantidad: null, ...cambios };
}

const persona = (cambios: Partial<PersonaDelDia>): PersonaDelDia => ({
  trabajadorId: 't',
  nombre: 'Juan Pérez',
  situacion: 'presente',
  medioDia: false,
  causa: null,
  horas: null,
  horasExtra: null,
  horasExtraYaAnotadas: 0,
  descanso: 'no',
  jornada: 800,
  horasCortas: 400,
  tipoDePago: 'jornal',
  conceptoDelJornal: 'jornal',
  renglones: [],
  ...cambios,
});

const planear = (cambios: Partial<PersonaDelDia>) => armarPlanDelDia([persona(cambios)], [], REGLAS)[0]!;
const novedades = (cambios: Partial<PersonaDelDia>) =>
  planear(cambios).novedades.map(({ clase, cantidad, precio, parteDelDia, parteGarantizada }) => ({
    ...{ clase, cantidad, precio, parteDelDia, parteGarantizada },
  }));
const dias = (cantidad: number, precio: string | null = null) => ({
  ...{ clase: 'dias', cantidad, precio, parteDelDia: null, parteGarantizada: null },
});
const horas = (cantidad: number, parteDelDia: number, parteGarantizada: number | null = null) => ({
  ...{ clase: 'horas_ordinarias', cantidad, precio: '16', parteDelDia, parteGarantizada },
});
const porHora = (n: number) => [renglon('hora', { horas: n })];

describe('el día con horario corto', () => {
  it('«vino» es parte 1 y queda como jornada normal', () => {
    const plan = planear({ renglones: [renglon('dia')] });

    expect(plan.partes!.trabajada).toBe(10_000);
    expect(plan.persona.causa).toBe('horario_normal');
    expect(novedades({ renglones: [renglon('dia')] })).toEqual([dias(10_000)]);
  });

  it('quien se fue antes (3 de 4 horas) es parte 0.75, por jornal y por hora', () => {
    const fueAntes = { horas: 300, causa: 'acordado' as const };

    expect(novedades({ ...fueAntes, renglones: [renglon('dia')] })).toEqual([dias(7500)]);
    expect(novedades({ causa: 'acordado', renglones: porHora(300) })).toEqual([horas(300, 3750), dias(3750, '128.00')]);
  });

  it('por hora paga las 4 horas y la mitad que falta del día, a su precio', () => {
    expect(novedades({ renglones: porHora(400) })).toEqual([horas(400, 5000), dias(5000, '128.00')]);
  });

  it('con «solo el mínimo», por hora no nace la novedad por día y las horas garantizan su parte', () => {
    const cambios = { renglones: porHora(400), porHoraSoloMinimo: true };

    expect(novedades(cambios)).toEqual([horas(400, 10_000, 10_000)]);
  });

  it('lluvia a las 3 horas por hora garantiza el día entero: no paga menos que quien se fue', () => {
    const lluvia = novedades({ causa: 'lluvia', renglones: porHora(300) });

    expect(lluvia).toEqual([horas(300, 3750, 10_000), dias(3750, '128.00')]);
  });

  it('a destajo, 3 de 4 horas mide el mínimo sobre 0.75', () => {
    const tarea = renglon('destajo', { cantidad: 3000 });

    expect(novedades({ tipoDePago: 'destajo', causa: 'acordado', horas: 300, renglones: [tarea] })).toEqual([
      { clase: 'unidades', cantidad: 3000, precio: '16', parteDelDia: 7500, parteGarantizada: null },
    ]);
  });

  it('lo que pasa de las 4 horas es extra, también para quien tiene sueldo', () => {
    expect(novedades({ horasExtra: 200 })).toMatchObject([dias(10_000), { clase: 'horas', cantidad: 200 }]);
    expect(novedades({ tipoDePago: 'sueldo', renglones: porHora(600) })).toMatchObject([
      { clase: 'horas', cantidad: 200 },
    ]);
  });

  it('un día mixto (medio por día y 2 horas por hora) reparte sobre las 4 horas', () => {
    const porDia = renglon('dia');

    expect(planear({ renglones: [renglon('hora', { horas: 200 }), porDia] }).partes!.partes).toEqual([5000, 5000]);
  });

  it('un día corto de 5 horas a jornal no choca con el pago por medios días', () => {
    expect(novedades({ horasCortas: 500, renglones: [renglon('dia')] })).toEqual([dias(10_000)]);
  });

  it('no se aplica a jornada menor o igual, ni en descanso, asueto o medio asueto', () => {
    const casos = [
      { jornada: 400, descanso: 'no' as const },
      { jornada: 800, descanso: 'si' as const },
      { jornada: 800, descanso: 'mas_de_medio_dia' as const },
    ];

    expect(casos.map((c) => horasCortasDe(c, 400))).toEqual([null, null, null]);
    expect(horasCortasDe({ jornada: 800, descanso: 'no' }, 400)).toBe(400);
  });
});

describe('la extra del día corto desde el límite semanal (44 horas)', () => {
  const conExtra = (llevadas: number) => planear({ horasExtra: 200, libreEnLaSemana: 4400 - llevadas });

  it('con la semana completa (40 + 4) las 2 horas son extra y se pagan', () => {
    const plan = conExtra(4000);

    expect(plan.revisiones).toEqual([]);
    expect(plan.novedades).toMatchObject([{ clase: 'dias' }, { clase: 'horas', cantidad: 200 }]);
  });

  it('con una falta (32 + 4) las 2 horas quedan por revisar, nunca se descartan', () => {
    const plan = conExtra(3200);

    expect(plan.revisiones).toEqual([{ causa: 'horas_antes_del_limite', horas: 200 }]);
    expect(plan.novedades.map(({ clase }) => clase)).toEqual(['dias']);
  });

  it('lo que cruza el límite se reparte: una hora espera y la otra se paga', () => {
    const plan = conExtra(3900);

    expect(plan.revisiones).toEqual([{ causa: 'horas_antes_del_limite', horas: 100 }]);
    expect(plan.novedades).toMatchObject([{ clase: 'dias' }, { clase: 'horas', cantidad: 100 }]);
  });
});

describe('el horario con que llega el día', () => {
  const sabado = { fecha: '2026-03-07', horas: '4', dijoElSabado: false };
  const corto = { modo: 'corto' as const, horas: '4.00', vigenteDesde: '2026-01-01', deLaCuadrilla: false };
  const sinDefinir = { modo: 'se_pregunta' as const, horas: null, vigenteDesde: null, deLaCuadrilla: false };
  const caporal = { rige: sinDefinir, puedeResponder: true };

  it('tiene que ser el que rige, o el que el día ya tenía', () => {
    expect(() => exigirElHorarioDelDia(sabado, { rige: corto, puedeResponder: true })).not.toThrow();
    expect(() => exigirElHorarioDelDia({ ...sabado, horas: null }, { rige: corto, puedeResponder: true })).toThrow();
    const guardado = { horas: null, dijoElSabado: false };
    const acepta = { rige: corto, puedeResponder: true, guardado };
    expect(() => exigirElHorarioDelDia({ ...sabado, horas: null }, acepta)).not.toThrow();
  });

  it('sin definir se responde solo en sábado y quien puede', () => {
    expect(() => exigirElHorarioDelDia(sabado, caporal)).not.toThrow();
    expect(() => exigirElHorarioDelDia({ ...sabado, fecha: '2026-03-06' }, caporal)).toThrow();
    expect(() => exigirElHorarioDelDia(sabado, { rige: sinDefinir, puedeResponder: false })).toThrow(/oficina/);
  });
});
