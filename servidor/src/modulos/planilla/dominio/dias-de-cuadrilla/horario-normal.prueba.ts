import { describe, expect, it } from 'vitest';
import type { FormaDelDia, PersonaDelDia, RenglonDeLaPersona } from './persona-del-dia.js';
import { armarPlanDelDia, type ReglasDelPlan } from './plan-del-dia.js';

/** Los ejemplos del dictamen del abogado laboral sobre el sábado que termina a mediodía por costumbre (§6.4). */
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

const sabado = (cambios: Partial<PersonaDelDia>): PersonaDelDia => ({
  trabajadorId: 't',
  nombre: 'Juan Pérez',
  situacion: 'presente',
  medioDia: true,
  causa: 'horario_normal',
  horas: null,
  horasExtra: null,
  horasExtraYaAnotadas: 0,
  descanso: 'no',
  jornada: 800,
  tipoDePago: 'jornal',
  conceptoDelJornal: 'jornal',
  renglones: [],
  ...cambios,
});

const planear = (cambios: Partial<PersonaDelDia>) => armarPlanDelDia([sabado(cambios)], [], REGLAS)[0]!;
const novedades = (cambios: Partial<PersonaDelDia>) =>
  planear(cambios).novedades.map(({ clase, cantidad, precio, parteDelDia, parteGarantizada }) => ({
    ...{ clase, cantidad, precio, parteDelDia, parteGarantizada },
  }));
const dias = (cantidad: number, precio: string | null = null) => ({
  ...{ clase: 'dias', cantidad, precio, parteDelDia: null, parteGarantizada: null },
});

describe('el sábado de jornada normal', () => {
  it('a jornal es un día entero, con labor o sin ella, y la asistencia guarda el medio día', () => {
    expect(novedades({ renglones: [renglon('dia')] })).toEqual([dias(10_000)]);
    expect(novedades({})).toEqual([dias(10_000)]);
    expect(planear({ renglones: [renglon('dia')] }).partes).toMatchObject({ trabajada: 5000, partes: [5000] });
  });

  it('por hora paga las horas y lo que falta para el día ordinario, a su precio', () => {
    const plan = { medioDia: false, renglones: [renglon('hora', { horas: 400 })] };

    expect(novedades(plan)).toEqual([
      { clase: 'horas_ordinarias', cantidad: 400, precio: '16', parteDelDia: 5000, parteGarantizada: null },
      dias(5000, '128.00'),
    ]);
  });

  it('a destajo lo producido cuenta como el día entero: el mínimo se mide completo', () => {
    const renglones = [renglon('destajo', { cantidad: 4000 })];

    expect(novedades({ tipoDePago: 'destajo', renglones })).toEqual([
      { clase: 'unidades', cantidad: 4000, precio: '16', parteDelDia: 10_000, parteGarantizada: null },
    ]);
  });

  it('a quien tiene sueldo no le nace nada', () => {
    expect(novedades({ tipoDePago: 'sueldo', renglones: [renglon('hora', { horas: 400 })] })).toEqual([]);
  });

  it('quien se fue antes sigue proporcional', () => {
    expect(novedades({ causa: 'acordado' })).toEqual([dias(5000)]);
  });
});
