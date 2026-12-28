/**
 * QA-11 (fallo 2): el séptimo de una semana cuya ordinaria se aprobó antes de registrar el goce se completa en la
 * planilla de vacaciones (o, si ya estaban pagadas, en la complementaria), sin pagarlo dos veces. Jornal de Q150.00: con tres días, la ordinaria paga Q75.00 y falta
 * la mitad del salario diario del goce.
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
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let contabilidad: ContabilidadDePlanilla;
let puestoId: string;

/** Una persona con su propio grupo semanal y lunes a miércoles anotados en la semana del 2 de marzo de 2026. */
async function personaConTresDias(): Promise<EscenarioDePlanilla> {
  const escenario = await prepararPlanilla(cuenta, { condicion: { puestoId } });
  const novedades = ['2026-03-02', '2026-03-03', '2026-03-04'].map((fecha) => novedadDeDias(escenario, fecha));
  const anotadas = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, { novedades });
  expect(anotadas.estado, JSON.stringify(anotadas.cuerpo)).toBeLessThan(300);
  return escenario;
}

/** De jueves a sábado de esa semana. */
async function registrarElGoce(escenario: EscenarioDePlanilla, cambios: Record<string, unknown> = {}) {
  const respuesta = await cuenta.propietario.post(RUTA, {
    trabajadorId: escenario.trabajadorId,
    primerDia: '2026-03-05',
    diasHabiles: '3',
    pago: 'planilla',
    ...cambios,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { novedadId: string; avisos: { codigo: string; detalle: string | null }[] };
}

const calcular = async (planillaId: string) => {
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

const aprobacion = (planillaId: string) =>
  contabilidad.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, { motivoBajoMinimo: 'Acuerdo' });

async function aprobar(planillaId: string) {
  const respuesta = await aprobacion(planillaId);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

const anular = (planillaId: string) =>
  cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, { motivo: 'Se rehace la planilla' });

async function ordinariaCalculada(escenario: EscenarioDePlanilla): Promise<string> {
  const { id } = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  await calcular(id);
  return id;
}

async function deVacacionesCalculada({ grupoDePagoId }: EscenarioDePlanilla): Promise<string> {
  const creada = await cuenta.propietario.post(RUTA_DE_PLANILLAS, { grupoDePagoId, tipo: 'vacaciones', ...semana(0) });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  await calcular(creada.cuerpo.id);
  return creada.cuerpo.id;
}

/** La mitad del salario de un día con que se pagó el goce: lo que faltaba del séptimo de la semana (3 días de 6). */
async function medioDiarioDe(planillaId: string): Promise<number> {
  const [fila] = await comoPropietario<{ medio: number }>(
    `select round(l.valor * 100 / 2)::int as medio
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
      where r.planilla_id = $1 and l.naturaleza = 'vacaciones_gozadas'`,
    [planillaId],
  );
  return fila!.medio;
}

/** El séptimo que paga una planilla, en centavos. */
async function septimoDe(planillaId: string): Promise<number> {
  const [fila] = await comoPropietario<{ monto: number }>(
    `select coalesce(sum(round(l.monto * 100)), 0)::int as monto
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
       join planilla.conceptos c on c.id = l.concepto_id
      where r.planilla_id = $1 and c.clave_de_sistema = 'septimo_dia'`,
    [planillaId],
  );
  return fila!.monto;
}

beforeAll(async () => {
  const modulos = ['terceros', 'planilla', 'bancos', 'contabilidad'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Séptimo goce', usuario: 'propietarioseptimogoce', modulos });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  const puesto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(700, { salarioBase: '150' }));
  puestoId = puesto.cuerpo.id;
  const escenario = await prepararPlanilla(cuenta, { condicion: { puestoId } });
  contabilidad = await armarContabilidadDePlanilla(entorno, { cuenta, escenario }, { nombre: 'Séptimo' });
}, 120_000);

describe('el goce registrado antes de aprobar la semana', () => {
  it('la ordinaria paga el séptimo completo y la de vacaciones nada', async () => {
    const escenario = await personaConTresDias();
    await registrarElGoce(escenario);
    const ordinaria = await ordinariaCalculada(escenario);
    await aprobar(ordinaria);
    const vacaciones = await deVacacionesCalculada(escenario);

    // (3 × 150.00 + 3 × 152.08) ÷ 6 = Q151.04.
    expect([await septimoDe(ordinaria), await septimoDe(vacaciones)]).toEqual([15_104, 0]);
  });
});

describe('el goce registrado después de aprobar la semana', () => {
  let escenario: EscenarioDePlanilla;
  let ordinaria: string;
  let vacaciones: string;

  it('avisa la cifra y la planilla de vacaciones completa la diferencia', async () => {
    escenario = await personaConTresDias();
    ordinaria = await ordinariaCalculada(escenario);
    await aprobar(ordinaria);

    const { avisos } = await registrarElGoce(escenario);
    vacaciones = await deVacacionesCalculada(escenario);
    await aprobar(vacaciones);

    expect(avisos.map(({ codigo }) => codigo)).toContain('septimo_se_paga_en_vacaciones');
    expect(await septimoDe(ordinaria)).toBe(7_500);
    expect(await septimoDe(vacaciones)).toBe(await medioDiarioDe(vacaciones));
  });

  it('anular la ordinaria avisa y, al rehacerla, se le resta lo que pagó la de vacaciones', async () => {
    const anulada = await anular(ordinaria);
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(anulada.cuerpo.advertencias).toContainEqual(
      expect.objectContaining({ codigo: 'septimo_pagado_en_vacaciones' }),
    );

    ordinaria = await ordinariaCalculada(escenario);
    await aprobar(ordinaria);

    // Entre las dos, el séptimo completo de la semana: ni un centavo dos veces.
    expect((await septimoDe(ordinaria)) + (await septimoDe(vacaciones))).toBe(15_104);
  });

  it('la de vacaciones no se anula mientras otra ya restó su séptimo', async () => {
    expect((await anular(vacaciones)).cuerpo.error?.codigo).toBe('septimo_ya_restado');

    expect((await anular(ordinaria)).estado).toBe(200);
    expect((await anular(vacaciones)).estado).toBe(200);
  });

  it('si lo pagado cambió desde el cálculo, pide recalcular al aprobar', async () => {
    const otra = await personaConTresDias();
    const primera = await ordinariaCalculada(otra);
    await aprobar(primera);
    await registrarElGoce(otra);
    const deGoce = await deVacacionesCalculada(otra);
    expect((await anular(primera)).estado).toBe(200);

    expect((await aprobacion(deGoce)).cuerpo.error?.codigo).toBe('septimo_por_recalcular');
  });
});

describe('las vacaciones que ya estaban pagadas', () => {
  it('el séptimo que falta se paga en la complementaria de esa semana', async () => {
    const escenario = await personaConTresDias();
    const ordinaria = await ordinariaCalculada(escenario);
    await aprobar(ordinaria);
    const { avisos } = await registrarElGoce(escenario, { pago: 'ya_pagado', observaciones: 'Pagadas en enero' });

    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${ordinaria}/complementaria`, {});
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    await calcular(creada.cuerpo.id);

    expect(avisos.map(({ codigo }) => codigo)).toContain('septimo_se_paga_en_complementaria');
    expect((await septimoDe(ordinaria)) + (await septimoDe(creada.cuerpo.id))).toBeGreaterThan(14_000);
    expect(await septimoDe(creada.cuerpo.id)).toBeGreaterThan(6_000);
  });

  it('con la complementaria aprobada, la ordinaria no se anula antes que ella: el séptimo no sale dos veces', async () => {
    const escenario = await personaConTresDias();
    const ordinaria = await ordinariaCalculada(escenario);
    await aprobar(ordinaria);
    await registrarElGoce(escenario, { pago: 'ya_pagado', observaciones: 'Pagadas en enero' });
    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${ordinaria}/complementaria`, {});
    await calcular(creada.cuerpo.id);
    await aprobar(creada.cuerpo.id);

    expect((await anular(ordinaria)).cuerpo.error?.codigo).toBe('septimo_completado_en_complementaria');

    expect((await anular(creada.cuerpo.id)).estado).toBe(200);
    expect((await anular(ordinaria)).estado).toBe(200);
    const rehecha = await ordinariaCalculada(escenario);
    await aprobar(rehecha);
    // Solo queda vigente la rehecha, con el séptimo completo de la semana.
    expect(await septimoDe(rehecha)).toBe(15_104);
  });
});
