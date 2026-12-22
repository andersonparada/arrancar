import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { RUTA_DE_PAGOS } from './planilla-pagos.soporte.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe, prestamoDe, recibosDe } from './planilla-descuentos.soporte.js';

/**
 * PL-8f, tercera revisión (2026-12-21): un embargo notificado después del fin de la relación se registra con la
 * ubicación de la relación mientras el finiquito no se haya pagado; y el reparto del embargo por fuente.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;

const FIN = '2026-03-06';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const FUENTE = 'Acuerdo de prueba embargo tardío del finiquito';

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Finiquito embargo tardío',
    usuario: 'propietarioembargotardio',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Del embargo tardío',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.embargos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  await terminarYAprobarLaOrdinaria();
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

async function terminarYAprobarLaOrdinaria(): Promise<void> {
  const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    fechaDeFin: FIN,
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  const fechas = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06'];
  const novedades = fechas.map((fecha) => novedadDeDias(escenario, fecha));
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

const embargo = (cambios: Record<string, unknown> = {}) =>
  embargoDe(escenario, {
    clase: 'embargo_alimentos',
    enLaLiquidacion: 'hasta_el_limite',
    fechaDeInicio: '2026-03-10',
    fechaDeNotificacion: '2026-03-10',
    ...cambios,
  });

async function calcularFiniquito(): Promise<string> {
  const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: escenario.grupoDePagoId,
    desde: FIN,
    hasta: FIN,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  return creada.cuerpo.id as string;
}

const anular = (ruta: string, id: string) =>
  cuenta.propietario.post(`${ruta}/${id}/anular`, { motivo: 'Cierre de la prueba' });
const auditoriaDe = (id: string) =>
  comoPropietario<{ accion: string; motivo: string | null }>(
    "select accion, motivo from core.auditoria where recurso = 'planilla.descuentos' and registro_id = $1 order by creado_en",
    [id],
  );

describe('un embargo notificado después del fin de la relación (PL-8f)', () => {
  it('se registra con un usuario normal mientras el finiquito no se aprobó, sin aviso', async () => {
    const respuesta = await cuenta.propietario.post(RUTA_DE_DESCUENTOS, embargo());

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.advertencias ?? []).toEqual([]);
    expect((await auditoriaDe(respuesta.cuerpo.id)).map((e) => e.motivo)).toEqual([null]);
    await anular(RUTA_DE_DESCUENTOS, respuesta.cuerpo.id);
  });

  it('una fecha posterior a hoy se rechaza', async () => {
    const respuesta = await cuenta.propietario.post(RUTA_DE_DESCUENTOS, embargo({ fechaDeInicio: '2099-01-01' }));

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('embargo_con_fecha_futura');
  });

  it('solo los embargos pasan: un préstamo con inicio después del fin se rechaza', async () => {
    const respuesta = await cuenta.propietario.post(
      RUTA_DE_DESCUENTOS,
      prestamoDe(escenario, { fechaDeInicio: '2026-03-10' }),
    );

    expect(respuesta.estado).toBeGreaterThanOrEqual(400);
    expect(respuesta.cuerpo.error.codigo).not.toBe('embargo_con_fecha_futura');
  });

  it('con el finiquito aprobado sin pagar se registra con aviso y la auditoría lo anota para el pago', async () => {
    const id = await calcularFiniquito();
    expect((await aprobador.post(`${RUTA_DE_PLANILLAS}/${id}/aprobar`, MOTIVO)).estado).toBe(200);

    const respuesta = await cuenta.propietario.post(RUTA_DE_DESCUENTOS, embargo());

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.advertencias).toEqual([
      expect.objectContaining({ codigo: 'embargo_tras_aprobar_el_finiquito' }),
    ]);
    expect((await auditoriaDe(respuesta.cuerpo.id))[0]?.motivo).toBe(
      'Embargo registrado con un finiquito aprobado y sin pagar',
    );
    await anular(RUTA_DE_DESCUENTOS, respuesta.cuerpo.id);
    await ponerElPago(id, 'pendiente');
  });

  it('notificado después del pago del finiquito se rechaza: no hay qué retener', async () => {
    const filas = await comoPropietario<{ id: string }>(
      "select id from planilla.planillas where tipo = 'finiquito' and estado = 'aprobada'",
      [],
    );
    const id = filas[0]!.id;
    await pagar(id, '2026-03-08');

    const respuesta = await cuenta.propietario.post(RUTA_DE_DESCUENTOS, embargo());

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('embargo_activo_en_terminacion');
    expect(respuesta.cuerpo.error.mensaje).toBe(
      'El finiquito ya se pagó; no hay qué retener. Informe al juzgado la terminación de la relación.',
    );
    await anularElPago(id);
    await anular(RUTA_DE_PLANILLAS, id);
  });
});

describe('el reparto del embargo por fuente en el recibo del finiquito (PL-8f)', () => {
  it('lo detalla por fuente y la suma es la línea', async () => {
    const creado = await crearDescuento(cuenta.propietario, embargo({ fechaDeInicio: '2026-03-02' }));
    const planillaId = await calcularFiniquito();

    const [recibo] = await recibosDe(cuenta.propietario, planillaId);
    const linea = recibo!.lineas.find((l) => l.descuentoProgramadoId === creado.id)!;

    const reparto = (linea as unknown as { repartoPorFuente: Record<string, string> }).repartoPorFuente;
    expect(Object.keys(reparto).sort()).toEqual(['aguinaldo', 'bono14', 'indemnizacion', 'salarial']);
    const suma = Object.values(reparto).reduce((total, valor) => total + Math.round(Number(valor) * 100), 0);
    expect(suma).toBe(Math.round(Number(linea.monto) * 100));
    await cuenta.propietario.delete(`${RUTA_DE_PLANILLAS}/${planillaId}`);
    await anular(RUTA_DE_DESCUENTOS, creado.id);
  });
});

/** Fija el estado de pago del recibo del finiquito, como lo dejaría Pagos. */
const ponerElPago = (planillaId: string, estado: 'pendiente' | 'pagado') =>
  comoPropietario('update planilla.recibos set estado_de_pago = $2 where planilla_id = $1', [planillaId, estado]);

async function pagar(planillaId: string, fecha: string): Promise<void> {
  const [recibo] = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo;
  const pago = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/sin-banco`, {
    claveDeIdempotencia: randomUUID(),
    fecha,
    recibos: [{ reciboId: recibo.id, constancia: 'huella' }],
    pagador: 'Encargada de la finca',
  });
  expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
}

async function anularElPago(planillaId: string): Promise<void> {
  const [fila] = await comoPropietario<{ id: string }>(
    `select pr.pago_id as id from planilla.pagos_de_recibos pr join planilla.recibos r on r.id = pr.recibo_id
      where r.planilla_id = $1 and pr.vigente`,
    [planillaId],
  );
  const anulado = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/${fila!.id}/anular`, {
    motivo: 'Cierre de la prueba',
  });
  expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
}
