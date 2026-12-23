import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  semana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import {
  anotarJornada,
  crearCuadrilla,
  cuadrillaPropia,
  dosPersonas,
  repartir,
} from './planilla-cuadrillas.soporte.js';

/** El bloqueo al aprobar, el interviniente, la ficha, el reporte y la contingencia (PL-CU, §39.12 y §39.16). */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let planillaId: string;
let jornadaId: string;
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de temporada' };

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Aprobar con cuadrillas',
    usuario: 'propietarioaprobarcuad',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
  const sinProvision = await entorno.soporte.put('/api/configuracion/planilla.provisiones.indemnizacion', {
    nivel: 'empresa',
    valor: 'ninguna',
    motivo: 'Prueba',
  });
  expect(sinProvision.estado).toBe(204);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprueba',
    apellidos: 'Cuadrillas',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  const cuadrillaId = await crearCuadrilla(cuenta, cuadrillaPropia(escenario, { nombre: 'Carga sur' }));
  planillaId = (await crearPlanillaDeLaSemana(cuenta, escenario, 0)).id;
  // Un día suelto, para que la planilla tenga a quién pagar antes de repartir.
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/novedades`, {
    novedades: [novedadDeDias(escenario, '2026-03-04')],
  });
  jornadaId = await anotarJornada(cuenta, {
    cuadrillaId,
    localidadId: escenario.localidadId,
    fecha: semana(0).desde,
  });
});

const calcular = async () => {
  const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
};
const aprobar = () => aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, MOTIVO);
const enLaPlanilla = async () =>
  (await aprobador.get(`${RUTA_DE_PLANILLAS}/${planillaId}/jornadas-de-cuadrilla`)).cuerpo;
const periodo = () => `desde=${semana(0).desde}&hasta=${semana(0).hasta}`;

describe('aprobar con cuadrillas', () => {
  it('una jornada sin repartir detiene la aprobación, se ve en la ficha y en la contingencia', async () => {
    await calcular();

    const rechazada = await aprobar();
    const contingencia = await cuenta.propietario.get(`/api/planilla/reportes/contingencia-laboral?${periodo()}`);

    expect(rechazada.cuerpo.error.codigo).toBe('jornadas_sin_repartir');
    expect(await enLaPlanilla()).toMatchObject({
      alAprobar: 'bloquear',
      fueraDeSuAlcance: 0,
      jornadas: [{ cuadrilla: 'Carga sur', pendiente: 'sin_repartir', personas: 2 }],
    });
    expect(JSON.stringify(contingencia.cuerpo)).toContain('jornadas_sin_repartir');
    expect(JSON.stringify(contingencia.cuerpo)).toContain('El salario se debe aunque falte saber de quién es');
  });

  it('repartida después de calcular pide volver a calcular', async () => {
    const reparto = await repartir(cuenta, jornadaId, { asistentes: dosPersonas(escenario) });
    expect(reparto.estado, JSON.stringify(reparto.cuerpo)).toBe(200);

    const sinRecalcular = await aprobar();

    expect(sinRecalcular.cuerpo.error.codigo).toBe('reparto_sin_calcular');
  });

  it('calculada otra vez se aprueba, la ficha dice quién repartió y el reporte muestra las personas', async () => {
    await calcular();
    const ficha = await aprobador.get(`${RUTA_DE_PLANILLAS}/${planillaId}/cambios-desde-la-ultima`);
    const aprobada = await aprobar();
    const reporte = await cuenta.propietario.get(`/api/planilla/reportes/cuadrillas?${periodo()}`);

    expect(JSON.stringify(ficha.cuerpo)).toContain('reparto_de_cuadrilla');
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    expect(reporte.estado, JSON.stringify(reporte.cuerpo)).toBe(200);
    expect(reporte.cuerpo.filas).toHaveLength(1);
    expect(reporte.cuerpo.filas[0]).toMatchObject({ cuadrilla: 'Carga sur', situacion: 'En planilla cerrada' });
    expect(reporte.cuerpo.secciones[1].filas).toHaveLength(2);
  });

  it('lo que ya pagó una planilla aprobada no se anula', async () => {
    const anulada = await cuenta.propietario.post(`/api/planilla/jornadas-de-cuadrilla/${jornadaId}/anular`, {
      motivo: 'Tarde',
    });

    expect(anulada.cuerpo.error.codigo).toBe('jornada_en_planilla_cerrada');
  });
});
