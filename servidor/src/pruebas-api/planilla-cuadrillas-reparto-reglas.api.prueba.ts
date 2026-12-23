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
import { altaDeTrabajador, nuevaPersona, prepararEscenario, rastroDe } from './planilla-trabajadores.soporte.js';
import {
  anotarJornada,
  crearCuadrilla,
  cuadrillaPropia,
  repartir,
  RUTA_DE_CUADRILLAS,
  RUTA_DE_JORNADAS,
} from './planilla-cuadrillas.soporte.js';
import { configurar, crearConceptoPorUnidad, crearPuesto } from './planilla-cuadrillas-revision.soporte.js';

/** Las reglas del reparto, del catálogo y de la aprobación que pide §39.19. */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let otraPersona: string;
let mixto: string;
let porCaja: string;
let cuadrillaId: string;
let aprobador: ClienteApi;
const MOTIVOS = { motivoBajoMinimo: 'Acuerdo de temporada' };

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Reglas del reparto',
    usuario: 'propietarioreglascuad',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  await configurar({ entorno, cuenta }, 'planilla.provisiones.indemnizacion', 'ninguna');
  mixto = await crearPuesto(cuenta, { tipoDePago: 'mixto' });
  porCaja = await crearConceptoPorUnidad(cuenta, 'CAJA_REG', '2.50');
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador({ ...escenario, terceroId: await nuevaPersona(cuenta) }, { condicion: { puestoId: mixto } }),
  );
  otraPersona = alta.cuerpo.trabajador.id;
  cuadrillaId = await crearCuadrilla(
    cuenta,
    cuadrillaPropia(escenario, { nombre: 'Carga reglas', puestoId: mixto, conceptoDeUnidadesId: porCaja }),
  );
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprueba',
    apellidos: 'Reglas',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
});

const jornada = (fecha: string, cambios: { unidades?: string; personas?: number; cuadrillaId?: string } = {}) =>
  anotarJornada(cuenta, { cuadrillaId, localidadId: escenario.localidadId, fecha, personas: 1, ...cambios });

const solo = (trabajadorId: string, cambios: Record<string, unknown> = {}) => ({
  asistentes: [{ trabajadorId, jornales: '1', ...cambios }],
});

const codigoDe = (respuesta: { cuerpo: any }) => respuesta.cuerpo.error?.codigo;

describe('las reglas del reparto', () => {
  it('no da dos días a una persona, ni con dos repartos a la vez', async () => {
    const [primera, segunda] = [await jornada('2026-03-10'), await jornada('2026-03-10')];

    const respuestas = await Promise.all([
      repartir(cuenta, primera, solo(otraPersona)),
      repartir(cuenta, segunda, solo(otraPersona)),
    ]);

    expect(respuestas.map((r) => r.estado).sort(), JSON.stringify(respuestas.map((r) => r.cuerpo))).toEqual([200, 400]);
    expect(respuestas.map(codigoDe).filter(Boolean)).toEqual(['asistente_ya_registrado']);
  });

  it('conserva lo elegido para quien cobra mixto al volver a repartir', async () => {
    const id = await jornada('2026-03-11', { unidades: '10' });
    const primero = await repartir(cuenta, id, solo(otraPersona, { unidades: '10', sePagaPor: 'dia_y_tarea' }));

    const segundo = await repartir(cuenta, id, {
      ...solo(otraPersona, { unidades: '10' }),
      repartidaEn: primero.cuerpo.jornada.repartidaEn,
    });

    expect(segundo.cuerpo.jornada.asistentes[0].sePagaPor, JSON.stringify(segundo.cuerpo)).toBe('dia_y_tarea');
  });

  it('sin tarifa de la unidad no reparte', async () => {
    const sinValor = await crearConceptoPorUnidad(cuenta, 'SIN_TARIFA', null);
    const otra = await crearCuadrilla(
      cuenta,
      cuadrillaPropia(escenario, { puestoId: mixto, conceptoDeUnidadesId: sinValor }),
    );
    const id = await jornada('2026-03-12', { unidades: '5', cuadrillaId: otra });

    const respuesta = await repartir(cuenta, id, solo(otraPersona, { unidades: '5', sePagaPor: 'tarea' }));

    expect(codigoDe(respuesta), JSON.stringify(respuesta.cuerpo)).toBe('unidad_sin_tarifa');
  });

  it('a la persona de otro grupo la avisa o la rechaza, según la empresa', async () => {
    const ajeno = await prepararEscenario(cuenta);
    const alta = await cuenta.propietario.post(
      '/api/planilla/trabajadores',
      altaDeTrabajador(
        { ...escenario, terceroId: await nuevaPersona(cuenta) },
        { condicion: { grupoDePagoId: ajeno.grupoDePagoId } },
      ),
    );
    const id = await jornada('2026-03-13');
    await configurar({ entorno, cuenta }, 'planilla.cuadrillas.personas_de_otro_grupo', 'rechazar');

    const rechazada = await repartir(cuenta, id, solo(alta.cuerpo.trabajador.id));
    await configurar({ entorno, cuenta }, 'planilla.cuadrillas.personas_de_otro_grupo', 'avisar');
    const avisada = await repartir(cuenta, id, solo(alta.cuerpo.trabajador.id));

    expect(codigoDe(rechazada)).toBe('asistente_de_otro_grupo');
    expect(avisada.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toContain('asistente_de_otro_grupo');
  });
});

describe('el catálogo y la configuración', () => {
  it('cambiar la tarifa del contratista pide desde cuándo y solo mueve esas jornadas', async () => {
    const terceroId = await nuevaPersona(cuenta, { esProveedor: true });
    const datos = {
      nombre: 'Contratista de tarifa',
      clase: 'contratista',
      localidadId: escenario.localidadId,
      contratistaTerceroId: terceroId,
      contratoEscrito: true,
      mediosPropios: true,
      empresaDirigeElTrabajo: false,
      documentoDeCobro: 'factura',
      tarifaDiaria: '100',
      vigenteDesde: '2026-03-02',
    };
    const id = await crearCuadrilla(cuenta, datos);
    const antes = await jornada('2026-03-03', { cuadrillaId: id });
    const despues = await jornada('2026-03-09', { cuadrillaId: id });

    const sinFecha = await cuenta.propietario.put(`${RUTA_DE_CUADRILLAS}/${id}`, { ...datos, tarifaDiaria: '120' });
    const cambiada = await cuenta.propietario.put(`${RUTA_DE_CUADRILLAS}/${id}`, {
      ...datos,
      tarifaDiaria: '120',
      tarifaDesde: '2026-03-09',
    });
    const tarifaDe = async (jornadaId: string) =>
      (await cuenta.propietario.get(`${RUTA_DE_JORNADAS}/${jornadaId}`)).cuerpo.tarifaDiaria;

    expect(sinFecha.estado).toBe(400);
    expect(cambiada.cuerpo.jornadasConTarifaNueva).toBe(1);
    expect([await tarifaDe(antes), await tarifaDe(despues)]).toEqual(['100.00', '120.00']);
  });

  it('el Excel del catálogo se puede revisar de nuevo y la otra localidad se puede cerrar', async () => {
    const exportado = await cuenta.propietario.get(`${RUTA_DE_CUADRILLAS}/exportar`);
    const revision = await cuenta.propietario.subirImagen('POST', `${RUTA_DE_CUADRILLAS}/importar?ensayo=true`, {
      nombreArchivo: 'cuadrillas.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: exportado.cuerpo,
    });
    const otra = await prepararEscenario(cuenta);
    await configurar({ entorno, cuenta }, 'planilla.cuadrillas.jornadas_en_otra_localidad', false);
    const respuesta = await cuenta.propietario.post(RUTA_DE_JORNADAS, {
      cuadrillaId,
      localidadId: otra.localidadId,
      fecha: '2026-03-16',
      personas: 1,
    });
    await configurar({ entorno, cuenta }, 'planilla.cuadrillas.jornadas_en_otra_localidad', true);

    expect(revision.estado, JSON.stringify(revision.cuerpo)).toBe(200);
    expect(codigoDe(respuesta)).toBe('jornada_en_otra_localidad');
  });
});

/** La semana `n` calculada con un día suelto de la persona del escenario. */
async function planillaDe(n: number): Promise<string> {
  const planillaId = (await crearPlanillaDeLaSemana(cuenta, escenario, n)).id as string;
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/novedades`, {
    novedades: [novedadDeDias(escenario, semana(n).desde)],
  });
  return planillaId;
}

const calcular = (planillaId: string) => cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});

describe('la planilla con cuadrillas', () => {
  it('paga lo mismo un reparto que las novedades escritas a mano, y ya calculada no se vuelve a repartir', async () => {
    const [aMano, repartida] = [await planillaDe(6), await planillaDe(7)];
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${aMano}/novedades`, {
      novedades: [{ ...novedadDeDias(escenario, '2026-04-14'), trabajadorId: otraPersona }],
    });
    const id = await jornada('2026-04-21');
    const reparto = await repartir(cuenta, id, solo(otraPersona));
    await calcular(aMano);
    await calcular(repartida);
    const netoDe = async (planillaId: string) => {
      const recibos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo;
      return recibos.find((r: { trabajadorId: string }) => r.trabajadorId === otraPersona)?.neto;
    };

    const tarde = await repartir(cuenta, id, {
      ...solo(otraPersona),
      repartidaEn: reparto.cuerpo.jornada.repartidaEn,
    });

    expect(await netoDe(repartida)).toBeDefined();
    expect(await netoDe(repartida)).toBe(await netoDe(aMano));
    expect(codigoDe(tarde)).toBe('jornada_en_planilla_calculada');
  });

  it('con «avisar» se aprueba con motivo y queda anotado; lo anterior al período no detiene', async () => {
    await jornada('2026-03-30');
    const planillaId = await planillaDe(5);
    await jornada('2026-04-07');
    await calcular(planillaId);
    await configurar({ entorno, cuenta }, 'planilla.cuadrillas.jornadas_sin_repartir_al_aprobar', 'avisar');
    const aprobar = (cuerpo: object) => aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, cuerpo);

    const sinMotivo = await aprobar(MOTIVOS);
    const conMotivo = await aprobar({ ...MOTIVOS, motivoJornadasSinRepartir: 'Se pagan el viernes' });
    await configurar({ entorno, cuenta }, 'planilla.cuadrillas.jornadas_sin_repartir_al_aprobar', 'bloquear');

    expect(codigoDe(sinMotivo), JSON.stringify(sinMotivo.cuerpo)).toBe('jornadas_sin_repartir');
    expect(sinMotivo.cuerpo.error.mensaje).toContain('plazo de pago');
    expect(conMotivo.estado, JSON.stringify(conMotivo.cuerpo)).toBe(200);
    expect(JSON.stringify(await rastroDe('planilla.planillas', planillaId))).toContain('Se pagan el viernes');
  });

  it('quien repartió no la aprueba', async () => {
    const planillaId = await planillaDe(8);
    const id = await jornada('2026-04-28');
    await repartir(cuenta, id, solo(otraPersona));
    await calcular(planillaId);

    const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
      ...MOTIVOS,
      motivoJornadasSinRepartir: 'Se pagan el viernes',
    });

    expect(codigoDe(respuesta), JSON.stringify(respuesta.cuerpo)).toBe('interviniente_no_puede_aprobar');
  });
});
