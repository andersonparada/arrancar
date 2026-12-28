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
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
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
let ordinariaId: string;
let vacacionesId: string;

async function pasos(): Promise<string[]> {
  const respuesta = await cuenta.propietario.get(`${RUTA}/${goceId}/pasos-para-anular`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const lista = respuesta.cuerpo.pasos as Array<{ accion: string; planilla: { id: string } | null }>;
  return lista.map(({ accion, planilla }) => `${accion}:${planilla?.id ?? ''}`);
}

const anular = () => cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${goceId}/anular`, {});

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
  escenario = await prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id } });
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
