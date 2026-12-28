/**
 * VAC-2b: lo que hay que deshacer antes de anular un goce, en su orden, y el mensaje del rechazo, que no manda a una
 * complementaria. Sueldo de Q4,200.00 y un goce de jueves a sábado.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import {
  apagarElComplemento,
  crearPlanillaDeLaSemana,
  prepararPlanilla,
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { PERMISOS_DE_PAGOS, RUTA_DE_PAGOS } from './planilla-pagos.soporte.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/planilla/vacaciones';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let aprobador: Awaited<ReturnType<typeof crearUsuarioConPermisos>>;
let escenario: EscenarioDePlanilla;
let goceId: string;
let puestoId: string;
let ordinariaId: string;
let vacacionesId: string;

async function pasos(deGoce = goceId): Promise<string[]> {
  const respuesta = await cuenta.propietario.get(`${RUTA}/${deGoce}/pasos-para-anular`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const lista = respuesta.cuerpo.pasos as Array<{ accion: string; planilla: { id: string } | null }>;
  return lista.map(({ accion, planilla }) => `${accion}:${planilla?.id ?? ''}`);
}

const anular = () => cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${goceId}/anular`, {});

/** Otra persona a sueldo, en su propio grupo de pago, para no estorbar a la del escenario. */
const otraPersona = () => prepararPlanilla(cuenta, { condicion: { puestoId } });

async function registrarGoce(de: EscenarioDePlanilla, datos: Record<string, unknown>): Promise<string> {
  const respuesta = await cuenta.propietario.post(RUTA, { trabajadorId: de.trabajadorId, ...datos });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.novedadId;
}

async function calcularYAprobar(planillaId: string): Promise<void> {
  await hacer(`${planillaId}/calcular`);
  await hacer(`${planillaId}/aprobar`, { motivoBajoMinimo: 'Acuerdo de la finca' }, aprobador);
}

async function ordinariaAprobada(de: EscenarioDePlanilla, n: number): Promise<string> {
  const { id } = await crearPlanillaDeLaSemana(cuenta, de, n);
  await calcularYAprobar(id);
  return id;
}

async function crearPlanilla(ruta: string, cuerpo: object): Promise<string> {
  const respuesta = await cuenta.propietario.post(ruta, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id;
}

const anularPlanilla = (planillaId: string) => hacer(`${planillaId}/anular`, { motivo: 'Se calculó de más' });

async function hacer(accionSobre: string, cuerpo: object = {}, quien = cuenta.propietario) {
  const respuesta = await quien.post(`${RUTA_DE_PLANILLAS}/${accionSobre}`, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Pasos de goce', usuario: 'propietariopasosgoce', modulos });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Ajena a pasos', usuario: 'propietarioajenopasos', modulos });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  const puesto = await cuenta.propietario.post(
    '/api/planilla/puestos',
    datosDePuesto(500, { tipoDePago: 'sueldo', salarioBase: '4200', unidadDelSalario: 'mes' }),
  );
  puestoId = puesto.cuerpo.id;
  escenario = await otraPersona();
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Pasos',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.planillas.aprobar', 'planilla.montos.ver'],
  });
  const registrado = await cuenta.propietario.post(RUTA, {
    trabajadorId: escenario.trabajadorId,
    primerDia: '2026-03-12',
    diasHabiles: '3',
  });
  expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
  goceId = registrado.cuerpo.novedadId;
}, 120_000);

describe('pasos para anular un goce', () => {
  it('sin planillas que lo usen, no hay nada que deshacer', async () => {
    expect(await pasos()).toEqual([]);
  });

  it('con las dos calculadas, ambas vuelven a borrador', async () => {
    ordinariaId = (await crearPlanillaDeLaSemana(cuenta, escenario, 1)).id;
    await hacer(`${ordinariaId}/calcular`);
    const creada = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
      grupoDePagoId: escenario.grupoDePagoId,
      tipo: 'vacaciones',
      desde: '2026-03-12',
      hasta: '2026-03-31',
    });
    vacacionesId = creada.cuerpo.id;
    await hacer(`${vacacionesId}/calcular`);

    expect(await pasos()).toEqual([`volver_a_borrador:${vacacionesId}`, `volver_a_borrador:${ordinariaId}`]);
  });

  it('el rechazo de unas vacaciones con planilla no habla de complementaria', async () => {
    await hacer(`${ordinariaId}/volver-a-borrador`);

    const rechazo = await anular();

    expect(rechazo.cuerpo.error?.codigo).toBe('novedad_tomada');
    expect(rechazo.cuerpo.error?.mensaje).toContain('devuélvala a borrador');
    expect(rechazo.cuerpo.error?.mensaje).not.toContain('complementaria');
  });

  it('aprobada, se anula; y hechos los pasos las vacaciones se anulan', async () => {
    await hacer(`${vacacionesId}/aprobar`, { motivoBajoMinimo: 'Acuerdo de la finca' }, aprobador);
    expect(await pasos()).toEqual([`anular_planilla:${vacacionesId}`]);

    await hacer(`${vacacionesId}/anular`, { motivo: 'Se calculó de más' });

    expect(await pasos()).toEqual([]);
    expect((await anular()).estado).toBe(204);
  });

  it('de unas vacaciones anuladas o de otra cuenta no dice nada', async () => {
    const anuladas = await cuenta.propietario.get(`${RUTA}/${goceId}/pasos-para-anular`);
    const deOtra = await ajena.propietario.get(`${RUTA}/${goceId}/pasos-para-anular`);

    expect(anuladas.estado).toBe(404);
    expect(deOtra.estado).toBe(404);
  });
});

describe('cuando el goce toca dos ordinarias aprobadas', () => {
  it('lista las dos, y anuladas las dos se anula', async () => {
    const persona = await otraPersona();
    // De jueves a miércoles: dos semanas, aprobadas después de registrarlo.
    const goce = await registrarGoce(persona, { primerDia: '2026-03-12', diasHabiles: '6' });
    const primera = await ordinariaAprobada(persona, 1);
    const segunda = await ordinariaAprobada(persona, 2);

    expect(await pasos(goce)).toEqual([`anular_planilla:${primera}`, `anular_planilla:${segunda}`]);

    await anularPlanilla(primera);
    await anularPlanilla(segunda);
    expect(await pasos(goce)).toEqual([]);
    expect((await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${goce}/anular`, {})).estado).toBe(204);
  });
});

describe('con el finiquito pagado', () => {
  it('lo trata como una planilla más, una sola vez, de primero y con sus pagos antes', async () => {
    const persona = await otraPersona();
    const goce = await registrarGoce(persona, { primerDia: '2026-03-12', diasHabiles: '3' });
    const vacaciones = await crearPlanilla(RUTA_DE_PLANILLAS, {
      grupoDePagoId: persona.grupoDePagoId,
      tipo: 'vacaciones',
      desde: '2026-03-12',
      hasta: '2026-03-12',
    });
    await calcularYAprobar(vacaciones);
    await ordinariaAprobada(persona, 0);
    const ordinaria = await ordinariaAprobada(persona, 1);
    const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${persona.trabajadorId}/terminar`, {
      confirmoSinInamovilidad: true,
      fechaDeFin: '2026-03-15',
      causaDeFin: 'fin_de_plazo_u_obra',
    });
    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
    const finiquito = await crearPlanilla(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: persona.grupoDePagoId,
      desde: '2026-03-15',
      hasta: '2026-03-15',
    });
    await calcularYAprobar(finiquito);
    const [recibo] = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${finiquito}/recibos`)).cuerpo;
    const pago = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/sin-banco`, {
      recibos: [{ reciboId: recibo.id, constancia: 'huella' }],
      pagador: 'Encargada de la finca',
    });
    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);

    expect(await pasos(goce)).toEqual([
      `anular_pagos:${finiquito}`,
      `anular_planilla:${finiquito}`,
      `anular_planilla:${ordinaria}`,
      `anular_planilla:${vacaciones}`,
    ]);

    const [hecho] = (await cuenta.propietario.get(`${RUTA_DE_PAGOS}?planillaId=${finiquito}`)).cuerpo;
    const sinPago = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/${hecho.id}/anular`, { motivo: 'No se entregó' });
    expect(sinPago.estado, JSON.stringify(sinPago.cuerpo)).toBeLessThan(300);
    for (const planillaId of [finiquito, ordinaria, vacaciones]) await anularPlanilla(planillaId);
    expect(await pasos(goce)).toEqual([]);
    expect((await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${goce}/anular`, {})).estado).toBe(204);
  });
});

describe('los goces que tocan un período', () => {
  it('el servidor devuelve solo las vacaciones que duran hasta su primer día o más', async () => {
    const persona = await otraPersona();
    const goce = await registrarGoce(persona, { primerDia: '2026-03-12', diasHabiles: '3' });
    const del = async (desde: string, hasta: string) => {
      const filtro = `grupoDePagoId=${persona.grupoDePagoId}&motivo=vacaciones&terminaDesde=${desde}&hasta=${hasta}`;
      const respuesta = await cuenta.propietario.get(`${RUTA_DE_NOVEDADES}?${filtro}`);
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
      return (respuesta.cuerpo as Array<{ id: string }>).map(({ id }) => id);
    };
    const falta = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, {
      novedades: [
        {
          trabajadorId: persona.trabajadorId,
          fecha: '2026-03-09',
          clase: 'ausencia',
          motivoDeAusencia: 'injustificada',
          cantidad: '1',
        },
      ],
    });
    expect(falta.estado, JSON.stringify(falta.cuerpo)).toBe(201);

    expect(await del('2026-03-09', '2026-03-15')).toEqual([goce]);
    // El sábado 14 es su último día: la semana que empieza el 14 todavía lo toca y la del 15 no.
    expect(await del('2026-03-14', '2026-03-20')).toEqual([goce]);
    expect(await del('2026-03-15', '2026-03-21')).toEqual([]);
  });
});
