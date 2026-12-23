import { describe, expect, it } from 'vitest';
import { armarPlanDelDia, type ReglasDelPlan } from './plan-del-dia.js';
import type { FormaDelDia, PersonaDelDia, RenglonDeLaPersona } from './persona-del-dia.js';

const REGLAS: ReglasDelPlan = {
  conceptos: { horasExtra: 'extra' },
  jornadaTotalMaxima: 1200,
  repartoDeUnidades: 'partes_iguales',
};

const forma = (cambios: Partial<FormaDelDia> = {}): FormaDelDia => ({
  id: 'f',
  labor: 'Corte',
  forma: 'dia',
  unidad: null,
  usaJornalDeLaPersona: true,
  seSumaAlDia: false,
  conceptoId: 'jornal',
  peligrosa: false,
  ...cambios,
});

function renglon(deLaForma: FormaDelDia, cambios: Partial<RenglonDeLaPersona> = {}): RenglonDeLaPersona {
  const precio = deLaForma.usaJornalDeLaPersona ? null : { id: 'p', precio: '25' };
  const { forma: como, seSumaAlDia } = deLaForma;
  const base = { tarjeta: 0, deLaForma, precio, forma: como, seSumaAlDia, parte: null, horas: null, cantidad: null };
  return { ...base, ...cambios };
}

const persona = (cambios: Partial<PersonaDelDia> = {}): PersonaDelDia => ({
  trabajadorId: 't',
  nombre: 'Juan Pérez',
  situacion: 'presente',
  medioDia: false,
  causa: null,
  horas: null,
  horasExtra: null,
  horasExtraYaAnotadas: 0,
  jornada: 800,
  tipoDePago: 'jornal',
  conceptoDelJornal: 'jornal',
  renglones: [],
  ...cambios,
});

const planear = (datos: Partial<PersonaDelDia>) => armarPlanDelDia([persona(datos)], [], REGLAS)[0]!;
const resumen = (datos: Partial<PersonaDelDia>) =>
  planear(datos).novedades.map(({ clase, cantidad, parteDelDia }) => [clase, cantidad, parteDelDia]);
const codigoDe = (datos: Partial<PersonaDelDia>) => {
  try {
    planear(datos);
    return null;
  } catch (error) {
    return (error as { codigo: string }).codigo;
  }
};

const tarea = forma({ forma: 'destajo', unidad: 'caja', usaJornalDeLaPersona: false, conceptoId: 'destajo' });
const hora = forma({ forma: 'hora', usaJornalDeLaPersona: false, conceptoId: 'hora' });

describe('el plan del día de una persona', () => {
  it('parte el día entre medio jornal, tres tareas y dos horas en un solo día (caso 7)', () => {
    const renglones = [renglon(forma()), renglon(tarea, { cantidad: 300 }), renglon(hora, { horas: 200 })];
    const plan = planear({ renglones });

    expect(plan.partes!.partes).toEqual([5000, 2500, 2500]);
    expect(resumen({ renglones })).toEqual([
      ['dias', 5000, null],
      ['unidades', 300, 2500],
      ['horas_ordinarias', 200, 2500],
    ]);
  });

  it('paga con una sola novedad las tarjetas por día del mismo precio', () => {
    const renglones = [renglon(forma()), renglon(forma()), renglon(forma())];

    expect(resumen({ renglones })).toEqual([['dias', 10_000, null]]);
    expect(planear({ renglones }).pagaA).toEqual([0, 0, 0]);
  });

  it('sube a un día el jornal cortado por la empresa y respeta lo acordado', () => {
    const renglones = [renglon(forma())];

    expect(resumen({ medioDia: true, causa: 'lluvia', renglones })).toEqual([['dias', 10_000, null]]);
    expect(resumen({ medioDia: true, causa: 'acordado', renglones })).toEqual([['dias', 5000, null]]);
  });

  it('paga el jornal a quien vino sin labor, y sus horas extra aparte', () => {
    expect(resumen({ horasExtra: 200 })).toEqual([
      ['dias', 10_000, null],
      ['horas', 200, null],
    ]);
  });

  it('a quien tiene sueldo solo le nacen las extra y lo que se suma al día', () => {
    const suma = forma({ ...tarea, seSumaAlDia: true });
    const renglones = [renglon(forma()), renglon(tarea, { cantidad: 100 }), renglon(suma, { cantidad: 200 })];

    expect(resumen({ tipoDePago: 'sueldo', horasExtra: null, renglones })).toEqual([['unidades', 200, 0]]);
  });

  it('no cambia las partes de las demás por una tarea que se suma al día (§6.2, regla 4)', () => {
    const aparte = renglon(forma({ ...tarea, seSumaAlDia: true }), { cantidad: 100 });
    const renglones = [renglon(hora, { horas: 500 }), aparte];
    const esperado = [
      ['horas_ordinarias', 500, 6250],
      ['unidades', 100, 0],
    ];

    for (const tipoDePago of ['jornal', 'destajo'] as const) {
      expect(planear({ tipoDePago, causa: 'acordado', renglones }).partes!.trabajada).toBe(6250);
      expect(resumen({ tipoDePago, causa: 'acordado', renglones })).toEqual(esperado);
    }
  });

  it('dice qué falta antes de guardar', () => {
    const conPrecio = renglon(tarea, { cantidad: 100 });

    expect(codigoDe({ renglones: [renglon(tarea)] })).toBe('sin_cantidad');
    expect(codigoDe({ renglones: [{ ...conPrecio, precio: null }] })).toBe('sin_precio');
    expect(codigoDe({ tipoDePago: 'destajo', renglones: [renglon(forma())] })).toBe('sin_jornal');
    expect(codigoDe({ tipoDePago: 'destajo' })).toBe('sin_labor');
    expect(codigoDe({ horasExtra: 500 })).toBe('horas_por_revisar');
    expect(codigoDe({ horasExtra: 200, renglones: [conPrecio] })).toBe('horas_por_revisar');
    expect(codigoDe({ medioDia: true, renglones: [renglon(forma(), { parte: 2500 })] })).toBe(
      'pago_por_dia_no_es_medio',
    );
  });

  it('reparte 100 entre tres con el sobrante por el orden de la lista (caso 28)', () => {
    const personas = ['a', 'b', 'c'].map((id) => persona({ trabajadorId: id, renglones: [renglon(tarea)] }));
    const planes = armarPlanDelDia(personas, [{ modoDeCantidad: 'total_del_grupo', totalDelGrupo: 10_000 }], REGLAS);

    expect(planes.map((p) => p.persona.renglones[0]!.cantidad)).toEqual([3334, 3333, 3333]);
  });
});
