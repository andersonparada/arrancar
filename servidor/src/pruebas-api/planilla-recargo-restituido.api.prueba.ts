/**
 * QA-17: «Volver día común» restituye exactamente lo que el recargo anuló, y nada más. Jornal de Q128.00; semanas de
 * lunes a domingo desde el 2 de marzo de 2026.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  accionesDeAsuetos,
  datosDelAsueto,
  prepararAsuetos,
  RUTA_DE_ASUETOS,
} from './planilla-asuetos-de-empresa.soporte.js';
import { crearConceptoPorUnidad } from './planilla-cuadrillas-revision.soporte.js';
import {
  crearPlanillaDeLaSemana,
  novedadDeDias,
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { altaDePersona } from './planilla-reportes-contingencia.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let de: EscenarioDePlanilla;
let cajas: string;

const { enLaPlanilla, exito, asuetoDeEmpresa } = accionesDeAsuetos(() => ({ cuenta, de }));

const semanaDe = (fecha: string): number =>
  Math.floor((Date.parse(fecha) - Date.parse('2026-03-02')) / (7 * 86_400_000));

const unidades = (fecha: string, cantidad: string) => ({
  ...novedadDeDias(de, fecha, cantidad),
  clase: 'unidades',
  conceptoId: cajas,
});

/** La planilla de la semana de `fecha` con lo anotado, ya calculada; `mal` se anota y se anula antes. */
async function conAnotado(fecha: string, novedades: object[], mal?: object) {
  const planilla = await crearPlanillaDeLaSemana(cuenta, de, semanaDe(fecha));
  if (mal) await anotarYAnular(planilla.id, mal);
  await exito(planilla.id, 'novedades', { novedades });
  await exito(planilla.id, 'calcular');
  return { id: planilla.id };
}

/** Lo anotado mal se anula en «Novedades». */
async function anotarYAnular(planillaId: string, novedad: object): Promise<void> {
  const [anotada] = (await exito(planillaId, 'novedades', { novedades: [novedad] })) as { id: string }[];
  await anular(anotada!.id);
}

const resolver = (id: string, fecha: string, { accion = 'volver_dia_comun', personas = [de.trabajadorId] } = {}) =>
  enLaPlanilla(id, 'dias-en-descanso', {
    fecha,
    accion,
    motivo: 'La fecha cambió.',
    personas: personas.map((trabajadorId) => ({ trabajadorId })),
  });

async function resuelto(id: string, fecha: string, accion?: string): Promise<void> {
  await exito(id, 'calcular');
  const respuesta = await resolver(id, fecha, accion ? { accion } : {});
  expect(respuesta.cuerpo, JSON.stringify(respuesta.cuerpo)).toEqual({ resueltas: 1 });
  await exito(id, 'calcular');
}

async function quitar(asuetoId: string): Promise<void> {
  expect((await cuenta.propietario.delete(`${RUTA_DE_ASUETOS}/${asuetoId}`)).estado).toBe(204);
}

/** Un día común sobre un medio asueto, resuelto con «Pagar con recargo»: queda la mañana y la tarde recargada. */
async function medioAsuetoRecargado(fecha: string): Promise<{ id: string; asuetoId: string }> {
  const creado = await cuenta.propietario.post(RUTA_DE_ASUETOS, { ...datosDelAsueto(fecha), medioDia: true });
  const { id } = await conAnotado(fecha, [novedadDeDias(de, fecha)]);
  expect((await resolver(id, fecha, { accion: 'pagar_con_recargo' })).estado).toBe(200);
  return { id, asuetoId: creado.cuerpo.id as string };
}

async function pasarADiaEntero(fecha: string, asuetoId: string): Promise<void> {
  const entero = await cuenta.propietario.put(`${RUTA_DE_ASUETOS}/${asuetoId}`, datosDelAsueto(fecha));
  expect(entero.estado, JSON.stringify(entero.cuerpo)).toBe(200);
}

async function noTrabajoConElDiaEntero(fecha: string, { id, asuetoId }: { id: string; asuetoId: string }) {
  await pasarADiaEntero(fecha, asuetoId);
  await resuelto(id, fecha, 'no_trabajo');
}

async function anularLaManana(fecha: string): Promise<void> {
  const [manana] = await comoPropietario<{ id: string }>(
    `select id from planilla.novedades where trabajador_id = $1 and fecha = $2 and estado = 'vigente' and clase = 'dias'`,
    [de.trabajadorId, fecha],
  );
  await anular(manana!.id);
}

async function anular(novedadId: string): Promise<void> {
  const anulada = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${novedadId}/anular`, { motivo: 'Mal anotado.' });
  expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);
}

const vigentes = (fecha: string, trabajadorId = de.trabajadorId) =>
  comoPropietario<{ clase: string; cantidad: string }>(
    `select clase, cantidad::numeric(10,2)::text as cantidad from planilla.novedades
      where trabajador_id = $1 and fecha = $2 and estado = 'vigente' order by clase, cantidad`,
    [trabajadorId, fecha],
  );

/** Deja el recargo como los anotados antes de guardar qué reemplazaban. */
const comoAntes = (fecha: string, trabajadorId = de.trabajadorId) =>
  comoPropietario(
    `update planilla.novedades set comunes_anuladas = null, manana_agregada_id = null
      where trabajador_id = $1 and fecha = $2 and estado = 'vigente' and clase = 'horas_en_descanso_o_asueto'`,
    [trabajadorId, fecha],
  );

beforeAll(async () => {
  ({ cuenta, de } = await prepararAsuetos(entorno, 'Recargo restituido'));
  cajas = await crearConceptoPorUnidad(cuenta, 'CAJA_A_MANO', '2');
}, 120_000);

describe('«Volver día común» (QA-17)', () => {
  it.each([
    {
      caso: 'cajas con un dedazo',
      fecha: '2026-03-04',
      anotar: (f: string, n: string) => unidades(f, n),
      mal: '400',
      bien: '40',
      clase: 'unidades',
    },
    {
      caso: 'medio jornal mal anotado',
      fecha: '2026-03-11',
      anotar: (f: string, n: string) => novedadDeDias(de, f, n),
      mal: '0.5',
      bien: '0.5',
      clase: 'dias',
    },
  ])(
    '$caso: lo anulado a mano no revive',
    async ({ fecha, anotar, mal, bien, clase }) => {
      const asuetoId = await asuetoDeEmpresa(fecha);
      const { id } = await conAnotado(fecha, [anotar(fecha, bien)], anotar(fecha, mal));
      await resuelto(id, fecha, 'pagar_con_recargo');
      await quitar(asuetoId);

      await resuelto(id, fecha);

      expect(await vigentes(fecha)).toEqual([{ clase, cantidad: Number(bien).toFixed(2) }]);
    },
    120_000,
  );

  it('crear, recargar y mover dos veces seguidas deja un solo día', async () => {
    const [fecha, despues] = ['2026-03-18', '2026-03-19'];
    const primero = await asuetoDeEmpresa(fecha);
    const { id } = await conAnotado(fecha, [novedadDeDias(de, fecha)]);
    await resuelto(id, fecha, 'pagar_con_recargo');
    await quitar(primero);
    await resuelto(id, fecha);

    const segundo = await asuetoDeEmpresa(fecha);
    await resuelto(id, fecha, 'pagar_con_recargo');
    const movido = await cuenta.propietario.put(`${RUTA_DE_ASUETOS}/${segundo}`, datosDelAsueto(despues));
    expect(movido.estado, JSON.stringify(movido.cuerpo)).toBe(200);
    await resuelto(id, fecha);

    expect(await vigentes(fecha)).toEqual([{ clase: 'dias', cantidad: '1.00' }]);
  }, 120_000);

  it('en medio asueto quita la mañana que agregó el botón y deja el día como estaba', async () => {
    const fecha = '2026-03-25';
    const { id, asuetoId } = await medioAsuetoRecargado(fecha);
    await exito(id, 'calcular');
    await quitar(asuetoId);

    await resuelto(id, fecha);

    expect(await vigentes(fecha)).toEqual([{ clase: 'dias', cantidad: '1.00' }]);
  }, 120_000);

  it.each([
    { caso: 'a mano en «Novedades»', fecha: '2026-04-15', quitarla: anularLaManana },
    { caso: 'con «No trabajó», ya de día entero', fecha: '2026-04-22', quitarla: noTrabajoConElDiaEntero },
  ])(
    'en medio asueto, la mañana del botón anulada $caso no revive',
    async ({ fecha, quitarla }) => {
      const { id, asuetoId } = await medioAsuetoRecargado(fecha);
      await quitarla(fecha, { id, asuetoId });
      await quitar(asuetoId);
      await exito(id, 'calcular');

      const rechazado = await resolver(id, fecha);

      expect(rechazado.cuerpo.error?.codigo, JSON.stringify(rechazado.cuerpo)).toBe('dia_comun_no_se_resuelve_asi');
      expect(rechazado.cuerpo.error?.mensaje).toContain('La mañana');
      expect(await vigentes(fecha)).toEqual([{ clase: 'horas_en_descanso_o_asueto', cantidad: '4.00' }]);
    },
    120_000,
  );

  it('en medio asueto pasado a día entero no hay segundo «Pagar con recargo», y volver deja un solo día', async () => {
    const fecha = '2026-04-29';
    const { id, asuetoId } = await medioAsuetoRecargado(fecha);
    await pasarADiaEntero(fecha, asuetoId);
    await exito(id, 'calcular');

    const segundo = await resolver(id, fecha, { accion: 'pagar_con_recargo' });

    expect(segundo.cuerpo.error?.mensaje, JSON.stringify(segundo.cuerpo)).toContain('ya está anotado');
    expect(segundo.cuerpo.error?.mensaje).toContain('En «Novedades» anule las dos novedades');
    expect(segundo.cuerpo.error?.mensaje).toContain('«Trabajo en descanso o asueto (horas)» con las horas del día');
    expect(await vigentes(fecha)).toEqual([
      { clase: 'dias', cantidad: '0.50' },
      { clase: 'horas_en_descanso_o_asueto', cantidad: '4.00' },
    ]);
    await quitar(asuetoId);
    await resuelto(id, fecha);
    expect(await vigentes(fecha)).toEqual([{ clase: 'dias', cantidad: '1.00' }]);
  }, 120_000);

  it('lo que dice ese mensaje funciona: anular las dos y anotar las horas del día completo', async () => {
    const fecha = '2026-05-06';
    const { id, asuetoId } = await medioAsuetoRecargado(fecha);
    await pasarADiaEntero(fecha, asuetoId);
    const anotadas = await comoPropietario<{ id: string; concepto_id: string; clase: string }>(
      `select id, concepto_id, clase from planilla.novedades where trabajador_id = $1 and fecha = $2 and estado = 'vigente'`,
      [de.trabajadorId, fecha],
    );
    for (const novedad of anotadas) await anular(novedad.id);
    const conceptoId = anotadas.find(({ clase }) => clase === 'horas_en_descanso_o_asueto')!.concepto_id;
    const delDia = { trabajadorId: de.trabajadorId, fecha, clase: 'horas_en_descanso_o_asueto', conceptoId };

    await exito(id, 'novedades', { novedades: [{ ...delDia, cantidad: '8.00' }] });
    await exito(id, 'calcular');

    expect(await vigentes(fecha)).toEqual([{ clase: 'horas_en_descanso_o_asueto', cantidad: '8.00' }]);
  }, 120_000);

  it('un recargo sin ese dato no se adivina: dice quién y cuándo, y no traba a las demás', async () => {
    const fecha = '2026-04-08';
    const otra = await altaDePersona(cuenta, { escenario: de });
    const asuetoId = await asuetoDeEmpresa(fecha);
    const deLaOtra = { ...novedadDeDias(de, fecha), trabajadorId: otra.trabajadorId };
    const { id } = await conAnotado(fecha, [novedadDeDias(de, fecha), deLaOtra]);
    const personas = [de.trabajadorId, otra.trabajadorId];
    expect((await resolver(id, fecha, { accion: 'pagar_con_recargo', personas })).estado).toBe(200);
    await comoAntes(fecha, otra.trabajadorId);
    await quitar(asuetoId);
    await exito(id, 'calcular');

    const respuesta = await resolver(id, fecha, { personas });

    expect(respuesta.cuerpo, JSON.stringify(respuesta.cuerpo)).toMatchObject({
      resueltas: 1,
      sinResolver: [{ trabajadorId: otra.trabajadorId, nombre: otra.nombre }],
    });
    const [sinResolver] = respuesta.cuerpo.sinResolver as { motivo: string }[];
    expect(sinResolver!.motivo).toContain(`${otra.nombre} del 08/04/2026`);
    expect(sinResolver!.motivo).toContain('«Novedades»');
    expect(await vigentes(fecha)).toEqual([{ clase: 'dias', cantidad: '1.00' }]);
    expect(await vigentes(fecha, otra.trabajadorId)).toEqual([
      { clase: 'horas_en_descanso_o_asueto', cantidad: '8.00' },
    ]);
    await exito(id, 'calcular');
    const sola = await resolver(id, fecha, { personas: [otra.trabajadorId] });
    expect(sola.cuerpo.error?.codigo, JSON.stringify(sola.cuerpo)).toBe('dia_comun_no_se_resuelve_asi');
    const revision = await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/revision`);
    expect(revision.cuerpo.recargosEnDiaComun).toMatchObject([{ personas: [{ nombre: otra.nombre }] }]);
  }, 120_000);
});
