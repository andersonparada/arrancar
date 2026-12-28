import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  prepararPlanilla,
  semana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { rastroDe } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let sinGrupos: ClienteApi;
let sinMontos: ClienteApi;

const PERMISOS_DE_PLANILLAS = [
  'planilla.planillas.ver',
  'planilla.planillas.crear',
  'planilla.planillas.anular',
  'planilla.novedades.ver',
];

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Planillas', usuario: 'propietarioplanillas', modulos });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Planillas ajena', usuario: 'propietarioplanillasajena', modulos });
  escenario = await prepararPlanilla(cuenta);
  sinGrupos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin grupos',
    apellidos: 'Asignados',
    permisos: PERMISOS_DE_PLANILLAS,
  });
  sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin montos',
    apellidos: 'De planilla',
    permisos: [...PERMISOS_DE_PLANILLAS, 'planilla.grupos-de-pago.ver-todos'],
  });
});

describe('crear planillas por API', () => {
  it('sugiere el período que sigue al último del grupo y lo crea con su número', async () => {
    const primera = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
    const sugerencia = await cuenta.propietario.get(
      `${RUTA_DE_PLANILLAS}/sugerencia?grupoDePagoId=${escenario.grupoDePagoId}`,
    );
    const segunda = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
      grupoDePagoId: escenario.grupoDePagoId,
      ...semana(1),
    });

    expect(primera).toMatchObject({ numero: 1, estado: 'borrador' });
    expect(sugerencia.cuerpo).toEqual({
      grupoDePagoId: escenario.grupoDePagoId,
      ...semana(1),
      fechaDePago: semana(1).hasta,
      mesDeSeguridadSocial: '2026-03-01',
      inicioDeLaEmpresa: null,
      primeraDelGrupo: false,
      primerDiaAnotado: null,
    });
    expect(segunda.estado).toBe(201);
    expect(segunda.cuerpo).toMatchObject({
      numero: 2,
      anio: 2026,
      tipo: 'ordinaria',
      fechaDePago: semana(1).hasta,
      fechaDeDevengo: semana(1).hasta,
      mesDeSeguridadSocial: '2026-03-01',
      totalNeto: '0.00',
    });
  });

  it('rechaza un período partido y uno repetido', async () => {
    const partido = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
      grupoDePagoId: escenario.grupoDePagoId,
      desde: '2026-04-07',
      hasta: '2026-04-13',
    });
    const repetido = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
      grupoDePagoId: escenario.grupoDePagoId,
      ...semana(0),
    });

    expect(partido.estado).toBe(400);
    expect(partido.cuerpo.error.codigo).toBe('periodo_fuera_del_grupo');
    expect(repetido.estado).toBe(422);
    expect(repetido.cuerpo.error.codigo).toBe('planilla_ya_existe');
  });

  it('acepta una fecha de pago y un mes de IGSS propios, y los valida', async () => {
    const propia = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
      grupoDePagoId: escenario.grupoDePagoId,
      ...semana(5),
      fechaDePago: '2026-04-10',
      mesDeSeguridadSocial: '2026-04-01',
    });
    const mesInvalido = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
      grupoDePagoId: escenario.grupoDePagoId,
      ...semana(6),
      mesDeSeguridadSocial: '2026-04-15',
    });

    expect(propia.cuerpo).toMatchObject({ fechaDePago: '2026-04-10', mesDeSeguridadSocial: '2026-04-01' });
    expect(mesInvalido.estado).toBe(400);
  });

  it('no crea planillas para un grupo inactivo', async () => {
    const grupo = (await cuenta.propietario.get(`/api/planilla/grupos-de-pago/${escenario.grupoDePagoId}`)).cuerpo;
    await cuenta.propietario.put(`/api/planilla/grupos-de-pago/${escenario.grupoDePagoId}`, {
      ...grupo,
      activo: false,
    });

    const respuesta = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
      grupoDePagoId: escenario.grupoDePagoId,
      ...semana(8),
    });
    await cuenta.propietario.put(`/api/planilla/grupos-de-pago/${escenario.grupoDePagoId}`, { ...grupo, activo: true });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('grupo_de_pago_inactivo');
  });
});

describe('ver planillas por API', () => {
  it('se listan con filtros y se abren por su id', async () => {
    const lista = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}?grupoDePagoId=${escenario.grupoDePagoId}`))
      .cuerpo;
    const borradores = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}?estado=borrador&anio=2026`)).cuerpo;
    const aprobadas = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}?estado=aprobada`)).cuerpo;
    const ficha = await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${lista[0].id}`);

    expect(lista.length).toBeGreaterThanOrEqual(3);
    expect(lista[0].desde >= lista[1].desde).toBe(true);
    expect(borradores.length).toBe(lista.length);
    expect(aprobadas).toEqual([]);
    expect(ficha.cuerpo).toEqual(lista[0]);
  });

  it('sin permiso de ver montos los totales salen en blanco', async () => {
    const conMontos = (await cuenta.propietario.get(RUTA_DE_PLANILLAS)).cuerpo[0];
    const lista = (await sinMontos.get(RUTA_DE_PLANILLAS)).cuerpo;
    const ficha = await sinMontos.get(`${RUTA_DE_PLANILLAS}/${conMontos.id}`);

    expect(conMontos.totalNeto).toBe('0.00');
    expect(lista[0]).toMatchObject({ totalDevengado: null, totalDescuentos: null, totalNeto: null });
    expect(ficha.cuerpo).toMatchObject({ totalAportes: null, totalProvisiones: null });
  });

  it('quien no ve el grupo de pago no ve ni crea sus planillas', async () => {
    const existente = (await cuenta.propietario.get(RUTA_DE_PLANILLAS)).cuerpo[0];

    expect((await sinGrupos.get(RUTA_DE_PLANILLAS)).cuerpo).toEqual([]);
    expect((await sinGrupos.get(`${RUTA_DE_PLANILLAS}/${existente.id}`)).estado).toBe(404);
    const crear = await sinGrupos.post(RUTA_DE_PLANILLAS, { grupoDePagoId: escenario.grupoDePagoId, ...semana(9) });
    expect(crear.estado).toBe(404);
  });

  it('una empresa de otra cuenta no ve las planillas', async () => {
    const existente = (await cuenta.propietario.get(RUTA_DE_PLANILLAS)).cuerpo[0];

    expect((await ajena.propietario.get(RUTA_DE_PLANILLAS)).cuerpo).toEqual([]);
    expect((await ajena.propietario.get(`${RUTA_DE_PLANILLAS}/${existente.id}`)).estado).toBe(404);
    expect((await ajena.propietario.delete(`${RUTA_DE_PLANILLAS}/${existente.id}`)).estado).toBe(404);
  });

  it('crear y descartar piden su permiso', async () => {
    const [existente] = (await cuenta.propietario.get(RUTA_DE_PLANILLAS)).cuerpo;
    const sinPermisos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lectura de planillas',
      permisos: ['planilla.planillas.ver', 'planilla.grupos-de-pago.ver-todos'],
    });

    expect((await sinPermisos.get(RUTA_DE_PLANILLAS)).estado).toBe(200);
    expect(
      (await sinPermisos.post(RUTA_DE_PLANILLAS, { grupoDePagoId: escenario.grupoDePagoId, ...semana(10) })).estado,
    ).toBe(403);
    expect((await sinPermisos.delete(`${RUTA_DE_PLANILLAS}/${existente.id}`)).estado).toBe(403);
  });
});

describe('descartar planillas por API', () => {
  it('borra un borrador, deja su rastro y libera el período', async () => {
    const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 12);

    const descartada = await cuenta.propietario.delete(`${RUTA_DE_PLANILLAS}/${planilla.id}`);
    const rastro = await rastroDe('planilla.planillas', planilla.id);
    const otra = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
      grupoDePagoId: escenario.grupoDePagoId,
      ...semana(12),
    });

    expect(descartada.estado).toBe(204);
    expect((await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planilla.id}`)).estado).toBe(404);
    expect(rastro).toHaveLength(1);
    expect(rastro[0]).toMatchObject({ accion: 'eliminar', anterior: { numero: planilla.numero, estado: 'borrador' } });
    expect(otra.estado).toBe(201);
  });

  it('una planilla calculada también se descarta, con el mismo rastro', async () => {
    const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 13);
    await comoPropietario("update planilla.planillas set estado = 'calculada' where id = $1", [planilla.id]);

    const respuesta = await cuenta.propietario.delete(`${RUTA_DE_PLANILLAS}/${planilla.id}`);

    expect(respuesta.estado).toBe(204);
    expect((await rastroDe('planilla.planillas', planilla.id)).map((fila) => fila.accion)).toEqual(['eliminar']);
  });

  it('el rastro de una planilla es permanente y sensible a los montos', async () => {
    const permanente = await comoPropietario<{ recurso: string }>(
      "select recurso from core.recursos_de_auditoria_permanente where recurso in ('planilla.planillas', 'planilla.novedades')",
      [],
    );

    expect(permanente.map((fila) => fila.recurso).sort()).toEqual(['planilla.novedades', 'planilla.planillas']);
  });
});
