import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  semana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { rastroDe } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let planillaId: string;
let sinMontos: ClienteApi;
let sinGrupos: ClienteApi;

const PERMISOS_DE_NOVEDADES = [
  'planilla.planillas.ver',
  'planilla.planillas.calcular',
  'planilla.novedades.ver',
  'planilla.novedades.crear',
  'empresas.localidades.ver-todas',
];
const dePlanilla = () => `${RUTA_DE_PLANILLAS}/${planillaId}/novedades`;
const lote = (...novedades: unknown[]) => ({ novedades });
const lunes = semana(0).desde;
const martes = '2026-03-03';

const horas = (cantidad: string, fecha = martes) => ({
  trabajadorId: escenario.trabajadorId,
  fecha,
  clase: 'horas',
  conceptoId: escenario.conceptos.horasExtra,
  cantidad,
});

const bono = (monto: string) => ({
  trabajadorId: escenario.trabajadorId,
  fecha: '2026-03-05',
  clase: 'monto',
  conceptoId: escenario.conceptos.bono,
  monto,
});

const intervinientes = () =>
  comoPropietario<{ papel: string; referencia_id: string; localidad_id: string }>(
    'select papel, referencia_id, localidad_id from planilla.intervinientes_de_planilla where planilla_id = $1',
    [planillaId],
  );

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Novedades', usuario: 'propietarionovedades', modulos });
  escenario = await prepararPlanilla(cuenta);
  planillaId = (await crearPlanillaDeLaSemana(cuenta, escenario, 0)).id;
  sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Novedades sin montos',
    apellidos: 'Montos',
    permisos: [...PERMISOS_DE_NOVEDADES, 'planilla.grupos-de-pago.ver-todos'],
  });
  sinGrupos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Novedades sin grupos',
    apellidos: 'Grupos',
    permisos: PERMISOS_DE_NOVEDADES,
  });
});

describe('novedades de una planilla por API', () => {
  it('registra días en un lote, copia la localidad y el grupo de la condición y anota a quien las registró', async () => {
    const respuesta = await cuenta.propietario.post(dePlanilla(), lote(novedadDeDias(escenario, lunes)));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toHaveLength(1);
    expect(respuesta.cuerpo[0]).toMatchObject({
      trabajadorId: escenario.trabajadorId,
      localidadId: escenario.localidadId,
      grupoDePagoId: escenario.grupoDePagoId,
      clase: 'dias',
      cantidad: '1.00',
      monto: null,
      origen: 'manual',
      planillaId: null,
      estado: 'vigente',
    });
    expect(await intervinientes()).toEqual([
      { papel: 'novedad', referencia_id: respuesta.cuerpo[0].id, localidad_id: escenario.localidadId },
    ]);
  });

  it('las lista por planilla y por filtros', async () => {
    const filtradas = await cuenta.propietario.get(
      `${RUTA_DE_NOVEDADES}?trabajadorId=${escenario.trabajadorId}&desde=${lunes}&hasta=${lunes}`,
    );

    expect(filtradas.cuerpo).toHaveLength(1);
  });

  it('rechaza días fuera de los topes y no deja nada a medias', async () => {
    const mediaMas = await cuenta.propietario.post(dePlanilla(), lote(novedadDeDias(escenario, martes, '1.5')));
    const pasadoDeUnDia = await cuenta.propietario.post(
      dePlanilla(),
      lote(novedadDeDias(escenario, martes), novedadDeDias(escenario, martes, '0.5')),
    );

    expect(mediaMas.estado).toBe(400);
    expect(mediaMas.cuerpo.error.codigo).toBe('novedad_invalida');
    expect(pasadoDeUnDia.estado).toBe(400);
    expect((await cuenta.propietario.get(`${RUTA_DE_NOVEDADES}?desde=${martes}&hasta=${martes}`)).cuerpo).toEqual([]);
  });

  it('horas: la jornada diurna de 8 más las extra no pasa de 12 (CT art. 122)', async () => {
    const cuatro = await cuenta.propietario.post(dePlanilla(), lote(horas('4')));
    const demasiadas = await cuenta.propietario.post(dePlanilla(), lote(horas('0.5')));
    const otroDia = await cuenta.propietario.post(dePlanilla(), lote(horas('4.5', '2026-03-04')));

    expect(cuatro.estado).toBe(201);
    expect(demasiadas.estado).toBe(400);
    expect(otroDia.estado).toBe(400);
  });

  it('el concepto debe corresponder a la clase de la novedad', async () => {
    const respuesta = await cuenta.propietario.post(
      dePlanilla(),
      lote({ ...horas('1', '2026-03-06'), conceptoId: escenario.conceptos.jornal }),
    );

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('concepto_no_sirve_para_la_novedad');
  });

  it('ausencias: llevan motivo y no concepto', async () => {
    const correcta = await cuenta.propietario.post(
      dePlanilla(),
      lote({
        trabajadorId: escenario.trabajadorId,
        fecha: '2026-03-07',
        clase: 'ausencia',
        motivoDeAusencia: 'injustificada',
        cantidad: '1',
      }),
    );
    const sinMotivo = await cuenta.propietario.post(
      dePlanilla(),
      lote({ trabajadorId: escenario.trabajadorId, fecha: '2026-03-08', clase: 'ausencia', cantidad: '1' }),
    );

    expect(correcta.estado).toBe(201);
    expect(correcta.cuerpo[0]).toMatchObject({
      clase: 'ausencia',
      conceptoId: null,
      motivoDeAusencia: 'injustificada',
    });
    expect(sinMotivo.estado).toBe(400);
  });

  it('cada novedad cae en el período de la planilla y en una fecha con relación vigente', async () => {
    const fuera = await cuenta.propietario.post(dePlanilla(), lote(novedadDeDias(escenario, semana(1).desde)));
    const antesDeLaRelacion = await cuenta.propietario.post(
      RUTA_DE_NOVEDADES + '/campo',
      lote(novedadDeDias(escenario, '2026-02-20')),
    );

    expect(fuera.estado).toBe(400);
    expect(fuera.cuerpo.error.codigo).toBe('novedad_fuera_del_periodo');
    expect(antesDeLaRelacion.estado).toBe(422);
    expect(antesDeLaRelacion.cuerpo.error.codigo).toBe('trabajador_sin_condicion_en_la_fecha');
  });

  it('solo se registran en un borrador', async () => {
    const calculada = (await crearPlanillaDeLaSemana(cuenta, escenario, 20)).id;
    await comoPropietario("update planilla.planillas set estado = 'calculada' where id = $1", [calculada]);

    const respuesta = await cuenta.propietario.post(
      `${RUTA_DE_PLANILLAS}/${calculada}/novedades`,
      lote(novedadDeDias(escenario, semana(20).desde)),
    );

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('planilla_no_editable');
  });
});

describe('novedades de monto por API', () => {
  it('sin ver montos no se escriben (400) ni se leen', async () => {
    const escrito = await sinMontos.post(dePlanilla(), lote(bono('250')));

    expect(escrito.estado).toBe(400);
    expect(escrito.cuerpo.error.codigo).toBe('montos_sin_permiso');
  });

  it('con montos se registran, quedan en la auditoría y quien no ve montos no las lee', async () => {
    const creada = await cuenta.propietario.post(dePlanilla(), lote(bono('250.5')));
    const id = creada.cuerpo[0].id;
    const roles = await intervinientes();
    const rastro = await rastroDe('planilla.novedades', id);
    const vistaSinMontos = await sinMontos.get(dePlanilla());

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo[0]).toMatchObject({ clase: 'monto', monto: '250.50', cantidad: null });
    expect(roles).toContainEqual(expect.objectContaining({ papel: 'novedad_de_monto', referencia_id: id }));
    expect(rastro).toHaveLength(1);
    expect(rastro[0]).toMatchObject({ accion: 'crear', anterior: { monto: '250.50' } });
    expect(JSON.stringify(vistaSinMontos.cuerpo)).not.toContain('250.5');
    expect(vistaSinMontos.cuerpo.find((n: { id: string }) => n.id === id)).toMatchObject({ monto: null });
  });
});

describe('novedades del celular (campo) por API', () => {
  it('se registran sin planilla, contra la condición vigente de cada persona', async () => {
    const respuesta = await cuenta.propietario.post(
      `${RUTA_DE_NOVEDADES}/campo`,
      lote(novedadDeDias(escenario, semana(2).desde, '0.5')),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo[0]).toMatchObject({ cantidad: '0.50', grupoDePagoId: escenario.grupoDePagoId });
  });

  it('quien no ve a la persona (sin grupo asignado) no le registra novedades', async () => {
    const respuesta = await sinGrupos.post(
      `${RUTA_DE_NOVEDADES}/campo`,
      lote(novedadDeDias(escenario, semana(2).desde)),
    );

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('trabajador_sin_condicion_en_la_fecha');
  });

  it('pide su permiso', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo lee',
      apellidos: 'Novedades',
      permisos: ['planilla.novedades.ver', 'planilla.planillas.ver'],
    });

    expect((await lector.post(`${RUTA_DE_NOVEDADES}/campo`, lote(horas('1')))).estado).toBe(403);
    expect((await lector.post(dePlanilla(), lote(horas('1')))).estado).toBe(403);
  });
});

describe('anular novedades por API', () => {
  it('anula una novedad libre, deja su rastro y ya no se lista', async () => {
    const creada = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, lote(horas('1', '2026-03-24')));
    const id = creada.cuerpo[0].id;

    const anulada = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${id}/anular`, {});
    const otraVez = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${id}/anular`, {});
    const rastro = await rastroDe('planilla.novedades', id);

    expect(anulada.estado).toBe(204);
    expect(otraVez.cuerpo.error.codigo).toBe('novedad_ya_anulada');
    expect(rastro.map((entrada) => entrada.accion)).toEqual(['anular']);
    expect((await cuenta.propietario.get(`${RUTA_DE_NOVEDADES}?desde=2026-03-24&hasta=2026-03-24`)).cuerpo).toEqual([]);
  });

  it('una novedad que una planilla ya tomó no se anula; si se libera, sí', async () => {
    const creada = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, lote(horas('1', '2026-03-25')));
    const id = creada.cuerpo[0].id;
    await comoPropietario('update planilla.novedades set planilla_id = $1 where id = $2', [planillaId, id]);

    const tomada = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${id}/anular`, {});
    await comoPropietario('update planilla.novedades set planilla_id = null where id = $1', [id]);
    const libre = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${id}/anular`, {});

    expect(tomada.estado).toBe(422);
    expect(tomada.cuerpo.error.codigo).toBe('novedad_tomada');
    expect(libre.estado).toBe(204);
  });

  it('descartar la planilla deja libres las novedades que había tomado', async () => {
    const propia = (await crearPlanillaDeLaSemana(cuenta, escenario, 30)).id;
    const creada = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, lote(horas('1', semana(30).desde)));
    const id = creada.cuerpo[0].id;
    await comoPropietario('update planilla.novedades set planilla_id = $1 where id = $2', [propia, id]);

    const descartada = await cuenta.propietario.delete(`${RUTA_DE_PLANILLAS}/${propia}`);
    const [novedad] = await comoPropietario<{ planilla_id: string | null }>(
      'select planilla_id from planilla.novedades where id = $1',
      [id],
    );

    expect(descartada.estado).toBe(204);
    expect(novedad!.planilla_id).toBeNull();
  });
});
