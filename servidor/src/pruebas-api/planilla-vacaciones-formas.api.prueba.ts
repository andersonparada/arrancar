/**
 * GOCE-1b: cada forma en que una condición paga salario ordinario, con el goce registrado antes y después de calcular y de
 * aprobar la ordinaria. Lo de los días del goce (jueves a sábado) sale una sola vez: o la ordinaria no lo paga, o el goce
 * aparte no se registra.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import {
  apagarElComplemento,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  semana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/planilla/vacaciones';
const CALCULADA = 'goce_en_ordinaria_calculada';
const SIN_REBAJA = 'goce_no_se_rebaja';

interface Forma {
  nombre: string;
  tipoDePago: 'sueldo' | 'jornal' | 'mixto';
  /** El salario ordinario propio de la condición; sin él, el del puesto. */
  concepto?: Record<string, unknown>;
  cantidad?: string;
  /** La respuesta al goce sobre la ordinaria calculada y sobre la aprobada; `null` si se admite. */
  calculada: string | null;
  aprobada: string | null;
  /** Lo que la ordinaria paga por la condición con el goce registrado antes (centavos); `null` si no se registra. */
  conGoce: number | null;
}

const sinRebaja = { calculada: SIN_REBAJA, aprobada: SIN_REBAJA, conGoce: null };

const FORMAS: Forma[] = [
  {
    nombre: 'el sueldo del tipo de pago',
    tipoDePago: 'sueldo',
    calculada: CALCULADA,
    aprobada: 'goce_en_sueldo_pagado',
    conGoce: 56_000,
  },
  {
    nombre: 'el jornal por los días anotados',
    tipoDePago: 'jornal',
    calculada: CALCULADA,
    aprobada: null,
    conGoce: 0,
  },
  {
    nombre: 'el monto fijo que se prorratea, de un mixto',
    tipoDePago: 'mixto',
    concepto: { formaDeCalculo: 'monto_fijo', valor: '700', proporcional: true },
    calculada: CALCULADA,
    aprobada: null,
    conGoce: 30_000,
  },
  {
    nombre: 'el monto fijo que no se prorratea',
    tipoDePago: 'mixto',
    concepto: { formaDeCalculo: 'monto_fijo', valor: '700', proporcional: false },
    calculada: CALCULADA,
    aprobada: 'goce_en_dias_pagados',
    conGoce: 40_000,
  },
  {
    nombre: 'el monto por mes',
    tipoDePago: 'mixto',
    concepto: { formaDeCalculo: 'monto_mensual', valor: '3100' },
    calculada: CALCULADA,
    aprobada: 'goce_en_dias_pagados',
    conGoce: 40_000,
  },
  {
    nombre: 'por día con cantidad fija',
    tipoDePago: 'jornal',
    concepto: { formaDeCalculo: 'por_dia', valor: '110' },
    cantidad: '6',
    ...sinRebaja,
  },
  {
    nombre: 'por hora con cantidad fija',
    tipoDePago: 'jornal',
    concepto: { formaDeCalculo: 'por_hora', valor: '14' },
    cantidad: '44',
    ...sinRebaja,
  },
  {
    nombre: 'por unidad con cantidad fija',
    tipoDePago: 'mixto',
    concepto: { formaDeCalculo: 'por_unidad', valor: '20', unidad: 'Quintal' },
    cantidad: '30',
    ...sinRebaja,
  },
  {
    nombre: 'un porcentaje',
    tipoDePago: 'mixto',
    concepto: { formaDeCalculo: 'porcentaje', valor: '10', baseDePorcentaje: 'devengado' },
    ...sinRebaja,
  },
  {
    nombre: 'una fórmula',
    tipoDePago: 'mixto',
    concepto: { formaDeCalculo: 'formula', valor: null, formulaTexto: '500' },
    ...sinRebaja,
  },
];

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let contabilidad: ContabilidadDePlanilla;
const escenarios: EscenarioDePlanilla[] = [];
/** La del monto por mes en la semana que empieza en marzo y termina en abril, y la que cambia de condición. */
let partida: EscenarioDePlanilla;
let cambiada: EscenarioDePlanilla;

async function conceptoDeSalario(indice: number, cambios: Record<string, unknown>): Promise<string> {
  const respuesta = await cuenta.propietario.post('/api/planilla/conceptos', {
    codigo: `SALARIO_${indice}`,
    nombre: `Salario ${indice}`,
    nombreEnRecibo: null,
    tipo: 'ingreso',
    naturaleza: 'salario_ordinario',
    referenciaDeProductividad: null,
    proporcional: false,
    baseDePorcentaje: null,
    conceptosBaseIds: [],
    unidad: null,
    ordenEnRecibo: 110 + indice,
    imprimir: true,
    activo: true,
    ...cambios,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id;
}

async function personaDe(forma: Forma, indice: number): Promise<EscenarioDePlanilla> {
  const salario = forma.tipoDePago === 'sueldo' ? { salarioBase: '4200', unidadDelSalario: 'mes' } : {};
  const puesto = await cuenta.propietario.post(
    '/api/planilla/puestos',
    datosDePuesto(600 + indice, { tipoDePago: forma.tipoDePago, ...salario }),
  );
  if (!forma.concepto) return prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id } });
  const conceptoId = await conceptoDeSalario(indice, forma.concepto);
  const valor = (forma.concepto['valor'] as string | null) ?? null;
  const conceptos = [{ conceptoId, valor, cantidad: forma.cantidad ?? null, consentimientoEn: null }];
  return prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id, ajustes: {}, conceptos } });
}

/** Un goce de `diasHabiles` desde `primerDia`; devuelve `null` si se registra o el código del rechazo. */
async function registrar(persona: EscenarioDePlanilla, primerDia: string, diasHabiles = '3'): Promise<string | null> {
  // El segundo goce de la persona es «partido» y pide motivo.
  const comun = { trabajadorId: persona.trabajadorId, pago: 'planilla', observaciones: 'Pidió partirlas' };
  const goce = { ...comun, primerDia, diasHabiles };
  const respuesta = await cuenta.propietario.post(RUTA, goce);
  if (respuesta.estado === 201) return null;
  return respuesta.cuerpo.error?.codigo ?? String(respuesta.estado);
}

/** La ordinaria de la semana `n` de la persona, con lunes a miércoles anotados si cobra por lo trabajado. */
async function ordinaria(persona: EscenarioDePlanilla, forma: Forma, n: number): Promise<string> {
  if (forma.tipoDePago !== 'sueldo') {
    const lunes = Date.parse(semana(n).desde);
    const fechas = [0, 1, 2].map((dia) => new Date(lunes + dia * 86_400_000).toISOString().slice(0, 10));
    const novedades = fechas.map((fecha) => novedadDeDias(persona, fecha));
    const anotadas = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, { novedades });
    expect(anotadas.estado, JSON.stringify(anotadas.cuerpo)).toBeLessThan(300);
  }
  return (await crearPlanillaDeLaSemana(cuenta, persona, n)).id;
}

const calcular = (planillaId: string) => cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});

async function calcularBien(planillaId: string): Promise<void> {
  const respuesta = await calcular(planillaId);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

async function aprobar(planillaId: string): Promise<void> {
  const respuesta = await contabilidad.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

/** El salario ordinario que los recibos de la planilla pagan por la condición misma, en centavos. */
async function pagadoPorLaCondicion(planillaId: string): Promise<number> {
  const [fila] = await comoPropietario<{ monto: number }>(
    `select coalesce(sum(round(l.monto * 100)), 0)::int as monto
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
      where r.planilla_id = $1 and l.origen = 'condicion' and l.naturaleza = 'salario_ordinario'`,
    [planillaId],
  );
  return fila!.monto;
}

beforeAll(async () => {
  const modulos = ['terceros', 'planilla', 'bancos', 'contabilidad'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Formas y goces', usuario: 'propietarioformas', modulos });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  for (const [indice, forma] of FORMAS.entries()) escenarios.push(await personaDe(forma, indice));
  const porMes = FORMAS.find(({ nombre }) => nombre === 'el monto por mes')!;
  partida = await personaDe(porMes, 20);
  cambiada = await personaDe(FORMAS[3]!, 21);
  const datos = { cuenta, escenario: escenarios[0]! };
  contabilidad = await armarContabilidadDePlanilla(entorno, datos, { nombre: 'Formas' });
}, 180_000);

describe.each(FORMAS.map((forma, indice) => ({ ...forma, indice })))('$nombre', (forma) => {
  it('con la ordinaria ya calculada y ya aprobada, lo que pagó no se vuelve a pagar', async () => {
    const persona = escenarios[forma.indice]!;
    const planillaId = await ordinaria(persona, forma, 0);
    await calcularBien(planillaId);
    expect(await registrar(persona, '2026-03-05')).toBe(forma.calculada);

    await aprobar(planillaId);

    expect(await registrar(persona, '2026-03-05')).toBe(forma.aprobada);
  });

  it('registrado antes, la ordinaria no paga esos días o el goce no se registra', async () => {
    const persona = escenarios[forma.indice]!;
    const respuesta = await registrar(persona, '2026-03-12');
    if (forma.conGoce === null) return expect(respuesta).toBe(SIN_REBAJA);
    expect(respuesta).toBeNull();
    const planillaId = await ordinaria(persona, forma, 1);

    await calcularBien(planillaId);
    await aprobar(planillaId);

    expect(await pagadoPorLaCondicion(planillaId)).toBe(forma.conGoce);
  });
});

describe('un monto por mes en la semana que empieza en marzo y termina en abril', () => {
  // Sin días anotados: el monto por mes se paga aunque no se anote nada y así no se cruza con el goce.
  const forma = { tipoDePago: 'sueldo' } as Forma;

  it('el goce en cualquiera de sus dos meses no se registra: antes, calculada ni aprobada', async () => {
    expect(await registrar(partida, '2026-03-30', '2')).toBe(SIN_REBAJA);
    const planillaId = await ordinaria(partida, forma, 4);
    await calcularBien(planillaId);
    expect(await registrar(partida, '2026-03-30', '2')).toBe(SIN_REBAJA);
    await aprobar(planillaId);

    expect(await registrar(partida, '2026-03-30', '2')).toBe(SIN_REBAJA);
  });
});

describe('la condición cambia después de registrar el goce', () => {
  it('si pasa a una cantidad fija, la ordinaria no se calcula y dice qué hacer', async () => {
    expect(await registrar(cambiada, '2026-03-12')).toBeNull();
    await comoPropietario(
      `update planilla.conceptos set forma_de_calculo = 'por_dia' where id in
         (select concepto_id from planilla.conceptos_de_condicion where condicion_id = $1)`,
      [cambiada.condicionId],
    );
    await comoPropietario(`update planilla.conceptos_de_condicion set cantidad = 6 where condicion_id = $1`, [
      cambiada.condicionId,
    ]);
    const planillaId = await ordinaria(cambiada, FORMAS[3]!, 1);

    const respuesta = await calcular(planillaId);

    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe(SIN_REBAJA);
    expect(respuesta.cuerpo.error.mensaje).toContain('quite la cantidad');
  });
});
