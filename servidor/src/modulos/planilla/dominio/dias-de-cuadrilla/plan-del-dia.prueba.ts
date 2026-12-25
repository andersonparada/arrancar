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
  descanso: 'no',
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

  it('guarda lo que todavía no se puede pagar, sin ninguna novedad de eso', () => {
    const conPrecio = renglon(tarea, { cantidad: 100 });

    expect(resumen({ renglones: [renglon(tarea)] })).toEqual([]);
    expect(resumen({ renglones: [{ ...conPrecio, precio: null }] })).toEqual([]);
    expect(resumen({ tipoDePago: 'destajo', renglones: [renglon(forma())] })).toEqual([]);
    expect(resumen({ tipoDePago: 'destajo' })).toEqual([]);
    const sinPrecioPorHora = [renglon(hora, { horas: 1000, precio: null })];
    expect(resumen({ renglones: sinPrecioPorHora })).toEqual([]);
  });

  it('solo rechaza lo mal escrito', () => {
    expect(codigoDe({ medioDia: true, renglones: [renglon(forma(), { parte: 2500 })] })).toBe(
      'pago_por_dia_no_es_medio',
    );
    expect(codigoDe({ horasExtra: 100, renglones: [renglon(hora, { horas: 800 })] })).toBe('dia_invalido');
  });

  it('paga hasta 12 horas y deja la que pasa por revisar (caso 31)', () => {
    const plan = planear({ horasExtra: 500 });

    expect(resumen({ horasExtra: 500 })).toEqual([
      ['dias', 10_000, null],
      ['horas', 400, null],
    ]);
    expect(plan.revisiones).toEqual([{ causa: 'horas_sobre_el_maximo', horas: 100 }]);
    const porHora = planear({ renglones: [renglon(hora, { horas: 1300 })] });
    expect(porHora.novedades.map(({ clase, cantidad }) => [clase, cantidad])).toEqual([
      ['horas_ordinarias', 800],
      ['horas', 400],
    ]);
    expect(porHora.revisiones).toEqual([{ causa: 'horas_sobre_el_maximo', horas: 100 }]);
  });

  it('cuenta las extra ya anotadas en otro lado para el tope', () => {
    expect(planear({ horasExtra: 300, horasExtraYaAnotadas: 300 }).revisiones).toEqual([
      { causa: 'horas_sobre_el_maximo', horas: 200 },
    ]);
  });

  it('deja todas las extra por revisar en labor peligrosa o con una tarea', () => {
    const peligrosa = renglon(forma({ peligrosa: true }));
    const conTarea = renglon(tarea, { cantidad: 100 });

    expect(planear({ horasExtra: 200, renglones: [peligrosa] }).revisiones).toEqual([
      { causa: 'horas_en_labor_peligrosa', horas: 200 },
    ]);
    expect(resumen({ horasExtra: 200, renglones: [conTarea] })).toEqual([['unidades', 100, 10_000]]);
    expect(planear({ horasExtra: 200, renglones: [conTarea] }).revisiones).toEqual([
      { causa: 'horas_extra_con_tareas', horas: 200 },
    ]);
  });

  it('en asueto o descanso no nace ninguna novedad y queda por revisar (caso 29)', () => {
    const plan = planear({ descanso: 'si', horasExtra: 200, renglones: [renglon(forma())] });

    expect(plan.novedades).toEqual([]);
    expect(plan.pagaA).toEqual([null]);
    expect(plan.revisiones).toEqual([{ causa: 'descanso_o_asueto', horas: null }]);
  });

  it('en descanso o asueto a destajo no pide aparte las extra: van en lo producido', () => {
    const conTarea = renglon(tarea, { cantidad: 100 });
    const soloDescanso = [{ causa: 'descanso_o_asueto', horas: null }];

    expect(planear({ descanso: 'si', horasExtra: 200, renglones: [conTarea] }).revisiones).toEqual(soloDescanso);
    const mixto = planear({ descanso: 'si', horasExtra: 200, renglones: [renglon(forma()), conTarea] });
    expect(mixto.revisiones).toHaveLength(2);
  });

  it('a destajo en descanso, las extra en labor peligrosa no se piden pero se avisan', () => {
    const peligrosa = renglon(forma({ forma: 'destajo', unidad: 'caja', peligrosa: true }), { cantidad: 100 });

    const conExtras = planear({ descanso: 'si', horasExtra: 200, renglones: [peligrosa] });
    expect(conExtras.revisiones).toHaveLength(1);
    expect(conExtras.extrasPeligrosasSinRevision).toBe(true);
    const sinExtras = planear({ descanso: 'si', renglones: [peligrosa] });
    expect(sinExtras.extrasPeligrosasSinRevision).toBe(false);
  });

  it('en un medio asueto solo cuenta si trabajó más de medio día', () => {
    const medio = planear({ descanso: 'mas_de_medio_dia', medioDia: true, causa: 'acordado' });

    expect(medio.revisiones).toEqual([]);
    expect(planear({ descanso: 'mas_de_medio_dia' }).revisiones).toHaveLength(1);
  });

  it('dice que el total no alcanza cuando a alguien le toca menos de una centésima', () => {
    const personas = ['a', 'b', 'c'].map((id) => persona({ trabajadorId: id, renglones: [renglon(tarea)] }));
    const total = [{ modoDeCantidad: 'total_del_grupo' as const, totalDelGrupo: 2 }];

    expect(() => armarPlanDelDia(personas, total, REGLAS)).toThrow('menos de una centésima');
  });

  it('reparte 100 entre tres con el sobrante por el orden de la lista (caso 28)', () => {
    const personas = ['a', 'b', 'c'].map((id) => persona({ trabajadorId: id, renglones: [renglon(tarea)] }));
    const planes = armarPlanDelDia(personas, [{ modoDeCantidad: 'total_del_grupo', totalDelGrupo: 10_000 }], REGLAS);

    expect(planes.map((p) => p.persona.renglones[0]!.cantidad)).toEqual([3334, 3333, 3333]);
  });
});

describe('cuando las labores no caben en el día', () => {
  it('dice a quién revisar: medio día con una labor por día y otra por tarea', () => {
    const renglones = [renglon(forma()), renglon(tarea, { cantidad: 100 })];

    expect(() => planear({ medioDia: true, causa: 'acordado', renglones })).toThrow(
      /labores anotadas de Juan Pérez piden más .* avise a la oficina/,
    );
  });
});

describe('«Vino unas horas» y «Hoy no le tocaba»', () => {
  it('paga al jornal la proporción de sus horas, también con dos labores por día de distinto precio', () => {
    const conPrecio = forma({ id: 'g', usaJornalDeLaPersona: false, conceptoId: 'faena' });

    expect(resumen({ horas: 500, causa: 'acordado', renglones: [renglon(forma())] })).toEqual([['dias', 6250, null]]);
    expect(resumen({ horas: 500, causa: 'acordado', renglones: [renglon(forma()), renglon(conPrecio)] })).toEqual([
      ['dias', 3125, null],
      ['dias', 3125, null],
    ]);
  });

  it('sin labor, las horas van a su jornal; si lo cortó la empresa, el día sube a entero', () => {
    expect(resumen({ horas: 300, causa: 'acordado' })).toEqual([['dias', 3750, null]]);
    expect(resumen({ horas: 300, causa: 'lluvia' })).toEqual([['dias', 10_000, null]]);
  });

  it('a destajo reparte entre las tareas solo lo que vino', () => {
    const renglones = [renglon(tarea, { cantidad: 300 }), renglon(tarea, { cantidad: 200 })];

    expect(planear({ horas: 400, causa: 'acordado', renglones }).partes!.partes).toEqual([2500, 2500]);
  });

  it('no admite la jornada entera como «unas horas»', () => {
    expect(codigoDe({ horas: 800 })).toBe('dia_invalido');
  });

  it('a quien no le tocaba no le nace nada', () => {
    const plan = planear({ situacion: 'no_le_tocaba' });

    expect([plan.partes, plan.novedades, plan.revisiones]).toEqual([null, [], []]);
  });
});
