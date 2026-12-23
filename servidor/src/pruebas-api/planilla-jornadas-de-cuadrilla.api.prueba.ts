import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_NOVEDADES, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { datosDePuesto, rastroDe } from './planilla-trabajadores.soporte.js';
import {
  anotarJornada,
  crearCuadrilla,
  cuadrillaPropia,
  dosPersonas,
  repartir,
  RUTA_DE_JORNADAS,
} from './planilla-cuadrillas.soporte.js';

/** Anotar, repartir, corregir y anular jornadas (PL-CU, §39.11). */
const entorno = usarEntornoApi();
const conceptoPorCaja = {
  codigo: 'POR_CAJA',
  nombre: 'Pago por caja',
  nombreEnRecibo: null,
  tipo: 'ingreso',
  naturaleza: 'salario_ordinario',
  formaDeCalculo: 'por_unidad',
  referenciaDeProductividad: null,
  valor: '2.50',
  proporcional: false,
  baseDePorcentaje: null,
  conceptosBaseIds: [],
  unidad: 'caja',
  ordenEnRecibo: 510,
  imprimir: true,
  activo: true,
};
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let cuadrillaId: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Jornadas',
    usuario: 'propietariojornadas',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  const mixto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(901, { tipoDePago: 'mixto' }));
  escenario = { ...escenario, puestoId: mixto.cuerpo.id };
  const porCaja = await cuenta.propietario.post('/api/planilla/conceptos', conceptoPorCaja);
  expect(porCaja.estado, JSON.stringify(porCaja.cuerpo)).toBe(201);
  cuadrillaId = await crearCuadrilla(cuenta, cuadrillaPropia(escenario, { conceptoDeUnidadesId: porCaja.cuerpo.id }));
});

const jornada = (fecha: string, cambios: { unidades?: string } = {}) =>
  anotarJornada(cuenta, { cuadrillaId, localidadId: escenario.localidadId, fecha, ...cambios });

const novedadesDe = async (fecha: string) =>
  (await cuenta.propietario.get(`${RUTA_DE_NOVEDADES}?desde=${fecha}&hasta=${fecha}`)).cuerpo as Array<{
    id: string;
    clase: string;
    origen: string;
    cantidad: string;
    jornadaDeCuadrillaId: string | null;
  }>;

const asistentesDe = async (id: string) => (await cuenta.propietario.get(`${RUTA_DE_JORNADAS}/${id}`)).cuerpo;

describe('jornadas de cuadrilla por API', () => {
  it('con la misma clave no se anota dos veces y no se anota un día futuro', async () => {
    const cuerpo = {
      cuadrillaId,
      localidadId: escenario.localidadId,
      fecha: '2026-03-02',
      personas: 2,
      claveDeIdempotencia: randomUUID(),
    };
    const primera = await cuenta.propietario.post(RUTA_DE_JORNADAS, cuerpo);
    const segunda = await cuenta.propietario.post(RUTA_DE_JORNADAS, cuerpo);
    const futura = await cuenta.propietario.post(RUTA_DE_JORNADAS, {
      ...cuerpo,
      claveDeIdempotencia: randomUUID(),
      fecha: '2099-01-01',
    });

    expect(segunda.cuerpo.jornada.id).toBe(primera.cuerpo.jornada.id);
    expect(futura.estado).toBeGreaterThanOrEqual(400);
  });

  it('repartir crea los días de cada persona y da de alta a quien falta', async () => {
    const id = await jornada('2026-03-03');

    const respuesta = await repartir(cuenta, id, { asistentes: dosPersonas(escenario) });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.jornada.situacion).toBe('repartida');
    expect(respuesta.cuerpo.jornada.asistentes).toHaveLength(2);
    expect(
      respuesta.cuerpo.jornada.asistentes.filter((a: { altaEnElReparto: boolean }) => a.altaEnElReparto),
    ).toHaveLength(1);
    const novedades = await novedadesDe('2026-03-03');
    expect(novedades).toHaveLength(2);
    expect(novedades[0]).toMatchObject({ clase: 'dias', origen: 'cuadrilla', jornadaDeCuadrillaId: id });
    expect((await rastroDe('planilla.jornadas-de-cuadrilla', id)).map((e) => e.accion)).toEqual(['confirmar']);
  });

  it('volver a repartir pide la versión vista y reemplaza lo anterior', async () => {
    const id = await jornada('2026-03-04', { unidades: '10' });
    const lista = [
      { trabajadorId: escenario.trabajadorId, jornales: '1', unidades: '10' },
      { personaNueva: dosPersonas(escenario)[1]!.personaNueva, jornales: '1' },
    ];
    const primero = await repartir(cuenta, id, { asistentes: lista });
    expect(primero.estado, JSON.stringify(primero.cuerpo)).toBe(200);
    const otro = primero.cuerpo.jornada.asistentes.find(
      (a: { trabajadorId: string }) => a.trabajadorId !== escenario.trabajadorId,
    );
    const nueva = [
      { trabajadorId: escenario.trabajadorId, jornales: '1', unidades: '4' },
      { trabajadorId: otro.trabajadorId, jornales: '1', unidades: '6' },
    ];

    const atrasado = await repartir(cuenta, id, { asistentes: nueva });
    const segundo = await repartir(cuenta, id, {
      asistentes: nueva,
      repartidaEn: primero.cuerpo.jornada.repartidaEn,
    });

    expect(atrasado.cuerpo.error.codigo).toBe('reparto_cambiado');
    expect(segundo.estado, JSON.stringify(segundo.cuerpo)).toBe(200);
    const unidades = (await novedadesDe('2026-03-04')).filter((n) => n.clase === 'unidades');
    // La de jornal cobra su día (el destajo no es de su puesto); la de pago mixto, sus unidades.
    expect(unidades.map((n) => Number(n.cantidad))).toEqual([6]);
    expect((await rastroDe('planilla.jornadas-de-cuadrilla', id)).map((e) => e.accion)).toEqual([
      'confirmar',
      'corregir',
    ]);
  });

  it('lo que no cuadra no escribe nada y su novedad no se anula suelta', async () => {
    const id = await jornada('2026-03-05');

    const incompleto = await repartir(cuenta, id, {
      asistentes: [{ trabajadorId: escenario.trabajadorId, jornales: '1' }],
    });
    expect(incompleto.cuerpo.error.codigo).toBe('reparto_no_cuadra');
    expect(await novedadesDe('2026-03-05')).toHaveLength(0);

    await repartir(cuenta, id, { asistentes: dosPersonas(escenario) });
    const [novedad] = await novedadesDe('2026-03-05');
    const anulada = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${novedad!.id}/anular`, { motivo: 'Error' });
    expect(anulada.cuerpo.error.codigo).toBe('novedad_de_una_cuadrilla');
  });

  it('corregir anula la jornada y sus días, y deja otra sin repartir', async () => {
    const id = await jornada('2026-03-06');
    await repartir(cuenta, id, { asistentes: dosPersonas(escenario) });

    const corregida = await cuenta.propietario.post(`${RUTA_DE_JORNADAS}/${id}/corregir`, {
      localidadId: escenario.localidadId,
      fecha: '2026-03-06',
      personas: 3,
      motivo: 'Eran tres',
    });

    expect(corregida.estado, JSON.stringify(corregida.cuerpo)).toBe(200);
    expect(corregida.cuerpo.jornada).toMatchObject({ personas: 3, situacion: 'sin_repartir' });
    expect((await asistentesDe(id)).situacion).toBe('anulada');
    expect(await novedadesDe('2026-03-06')).toHaveLength(0);

    const anulada = await cuenta.propietario.post(`${RUTA_DE_JORNADAS}/${corregida.cuerpo.jornada.id}/anular`, {
      motivo: 'No trabajaron',
    });
    expect(anulada.cuerpo.situacion).toBe('anulada');
  });

  it('las opciones y las personas sugeridas sirven a la pantalla de repartir', async () => {
    const id = await jornada('2026-03-09');

    const opciones = await cuenta.propietario.get(`${RUTA_DE_JORNADAS}/opciones`);
    const sugeridas = await cuenta.propietario.get(`${RUTA_DE_JORNADAS}/${id}/personas-sugeridas`);
    const lista = await cuenta.propietario.get(
      `${RUTA_DE_JORNADAS}?reparto=pendiente&desde=2026-03-01&hasta=2026-03-31`,
    );

    expect(opciones.estado).toBe(200);
    expect(sugeridas.estado, JSON.stringify(sugeridas.cuerpo)).toBe(200);
    expect(JSON.stringify(sugeridas.cuerpo)).toContain(escenario.trabajadorId);
    expect(lista.cuerpo.totales.personas).toBeGreaterThan(0);
  });
});
