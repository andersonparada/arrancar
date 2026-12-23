import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';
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
  personaNueva,
  repartir,
  RUTA_DE_JORNADAS,
} from './planilla-cuadrillas.soporte.js';
import { configurar, crearConceptoPorUnidad, crearPuesto } from './planilla-cuadrillas-revision.soporte.js';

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

interface NovedadListada {
  trabajadorId: string;
  clase: string;
  cantidad: string;
}

/** Una cuadrilla de pago mixto con unidades, con una persona que ya tiene ficha. */
async function cuadrillaConUnidades() {
  const puestoId = await crearPuesto(cuenta, { tipoDePago: 'mixto' });
  const porCaja = await crearConceptoPorUnidad(cuenta, 'CAJA_TARDE', '2.50');
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador({ ...escenario, terceroId: await nuevaPersona(cuenta) }, { condicion: { puestoId } }),
  );
  const id = await crearCuadrilla(cuenta, cuadrillaPropia(escenario, { puestoId, conceptoDeUnidadesId: porCaja }));
  return { id, conFicha: alta.cuerpo.trabajador.id as string };
}

const recibosDe = async (id: string) =>
  (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/recibos`)).cuerpo as Array<{
    trabajadorId: string;
    lineas: Array<{ cantidad: string | null; novedadId: string | null }>;
  }>;

/** Las cantidades que salieron de novedades en el recibo de cada persona, de menor a mayor. */
const pagadoPorNovedades = (recibos: Awaited<ReturnType<typeof recibosDe>>) =>
  Object.fromEntries(
    recibos.map((r) => [
      r.trabajadorId,
      r.lineas
        .filter((l) => l.novedadId !== null)
        .map((l) => Number(l.cantidad))
        .sort((a, b) => a - b),
    ]),
  );

const calculada = async (id: string) => {
  const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
};

describe('con «avisar», lo repartido después se paga en una complementaria', () => {
  it('cada persona cobra sus días y unidades una sola vez y la jornada queda cerrada', async () => {
    const cuadrilla = await cuadrillaConUnidades();
    const ordinaria = (await crearPlanillaDeLaSemana(cuenta, escenario, 2)).id as string;
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${ordinaria}/novedades`, {
      novedades: [novedadDeDias(escenario, semana(2).desde)],
    });
    const fecha = '2026-03-17';
    const tarde = await anotarJornada(cuenta, {
      cuadrillaId: cuadrilla.id,
      localidadId: escenario.localidadId,
      fecha,
      unidades: '10',
    });
    await calculada(ordinaria);
    await configurar({ entorno, cuenta }, 'planilla.cuadrillas.jornadas_sin_repartir_al_aprobar', 'avisar');
    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${ordinaria}/aprobar`, {
      ...MOTIVO,
      motivoJornadasSinRepartir: 'Se pagan el viernes',
    });
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);

    const reparto = await repartir(cuenta, tarde, {
      asistentes: [
        { trabajadorId: cuadrilla.conFicha, jornales: '1', unidades: '4', sePagaPor: 'dia_y_tarea' },
        { personaNueva: personaNueva(), jornales: '1', unidades: '6', sePagaPor: 'dia_y_tarea' },
      ],
    });
    expect(reparto.estado, JSON.stringify(reparto.cuerpo)).toBe(200);
    expect(reparto.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toContain('fecha_de_planilla_aprobada');
    const nueva = reparto.cuerpo.jornada.asistentes.find((a: { altaEnElReparto: boolean }) => a.altaEnElReparto);

    const complementaria = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${ordinaria}/complementaria`, {});
    expect(complementaria.estado, JSON.stringify(complementaria.cuerpo)).toBe(201);
    await calculada(complementaria.cuerpo.id);
    const pagada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${complementaria.cuerpo.id}/aprobar`, MOTIVO);
    expect(pagada.estado, JSON.stringify(pagada.cuerpo)).toBe(200);
    await configurar({ entorno, cuenta }, 'planilla.cuadrillas.jornadas_sin_repartir_al_aprobar', 'bloquear');

    const enComplementaria = pagadoPorNovedades(await recibosDe(complementaria.cuerpo.id));
    expect(enComplementaria).toEqual({ [cuadrilla.conFicha]: [1, 4], [nueva.trabajadorId]: [1, 6] });
    expect(Object.keys(pagadoPorNovedades(await recibosDe(ordinaria)))).toEqual([escenario.trabajadorId]);
    const novedades = (await cuenta.propietario.get(`/api/planilla/novedades?desde=${fecha}&hasta=${fecha}`))
      .cuerpo as NovedadListada[];
    expect(novedades).toHaveLength(4);

    const jornada = await cuenta.propietario.get(`${RUTA_DE_JORNADAS}/${tarde}`);
    const anulada = await cuenta.propietario.post(`${RUTA_DE_JORNADAS}/${tarde}/anular`, { motivo: 'Tarde' });
    expect(jornada.cuerpo.situacion, JSON.stringify(jornada.cuerpo)).toBe('en_planilla_cerrada');
    expect(anulada.cuerpo.error.codigo).toBe('jornada_en_planilla_cerrada');
  });
});
