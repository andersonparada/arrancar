/**
 * PL-8g (§37.29): las funciones que responden sin alcance no cruzan de empresa, el reporte marca el anticipo atrasado y
 * un anticipo entregado desde un retiro no entra a la corrección con Bancos activo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario, funcionInterna } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera, operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { anularPorError } from './planilla-pl8g-correccion.soporte.js';
import { RUTA_DE_DESCUENTOS as RUTA } from './planilla-descuentos.soporte.js';
import { RUTA_DE_RETIROS, fijarTopeDeRetiros, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararReintegrosPorPagar } from './planilla-pl8g-reintegros.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let prestamo: string;
let trabajadorId: string;

beforeAll(async () => {
  const preparado = await prepararReintegrosPorPagar(entorno);
  ({ cuenta, prestamo } = preparado);
  trabajadorId = preparado.escenario.trabajadorId;
  ajena = await darDeAltaCuenta(entorno, {
    nombre: 'Ajena al aislamiento',
    usuario: 'ajenaaislamiento',
    modulos: ['terceros', 'planilla'],
  });
  const reintegro = await cuenta.propietario.post(`${RUTA}/${prestamo}/reintegros`, {
    monto: '100.00',
    motivo: 'Se descontó de más en la planilla',
    forma: 'por_banco',
  });
  expect(reintegro.estado, JSON.stringify(reintegro.cuerpo)).toBe(201);
});

async function consultar(de: CuentaDePrueba, sql: string, parametros: unknown[]): Promise<unknown> {
  const sesion = { cuentaId: de.cuentaId, empresaId: de.empresaId };
  const [fila] = await comoAplicacion<{ r: unknown }>(sesion, { sql, parametros });
  return fila!.r;
}

describe('las funciones sin alcance responden solo de la empresa de la sesión', () => {
  it('reintegros por pagar al día', async () => {
    const sql = `select planilla.reintegros_por_pagar_al('2999-12-31') as r`;

    expect(await consultar(cuenta, sql, [])).toBe(1);
    expect(await consultar(ajena, sql, [])).toBe(0);
  });

  it('el reintegro que detiene un finiquito y por qué cerró lo de una planilla', async () => {
    const [{ planilla }] = (await comoPropietario<{ planilla: string }>(
      `select planilla_id as planilla from planilla.recibos where trabajador_id = $1 and vigente limit 1`,
      [trabajadorId],
    )) as [{ planilla: string }];
    const debe = `select planilla.debe_reintegro_en_la_relacion($1::uuid, '2026-12-31') as r`;
    const enElFiniquito = `select planilla.reintegros_por_pagar_en_el_finiquito($1::uuid)::int as r`;
    const causa = `select planilla.causa_de_lo_cerrado_despues_de($1::uuid) as r`;

    expect(await consultar(cuenta, debe, [trabajadorId])).toBe(true);
    expect(await consultar(ajena, debe, [trabajadorId])).toBe(false);
    expect(await consultar(ajena, enElFiniquito, [planilla])).toBe(0);
    expect(await consultar(ajena, causa, [planilla])).toBeNull();
  });

  it('el finiquito que tomó la relación, lo repartido de un retiro y los documentos repetidos', async () => {
    const tomo = `select planilla.finiquito_tomo_la_relacion_del_descuento($1::uuid) as r`;
    const repartido = `select a_anticipos::text as r from planilla.repartido_del_retiro($1::uuid)`;
    await comoPropietario(
      `update planilla.descuentos_programados set constancia_numero = 'AIS-1' where id = $1 and constancia_numero is null`,
      [prestamo],
    );
    const [documento] = await comoPropietario<{ clase: string; subtipo: string | null; numero: string }>(
      `select clase, subtipo_de_deuda as subtipo, constancia_numero as numero
         from planilla.descuentos_programados where id = $1`,
      [prestamo],
    );
    const repetidos = `select planilla.contar_documentos_repetidos($1, $2, $3, gen_random_uuid()) as r`;
    const parametros = [documento!.clase, documento!.subtipo, documento!.numero];

    expect(await funcionInterna(ajena.empresaId, tomo, [prestamo])).toBe(false);
    expect(await consultar(ajena, repartido, [prestamo])).toBe('0.00');
    expect(await consultar(cuenta, repetidos, parametros)).toBe(1);
    expect(await consultar(ajena, repetidos, parametros)).toBe(0);
  });
});

const reporte = async (hasta: string, extra = '') => {
  const respuesta = await cuenta.propietario.get(
    `/api/planilla/reportes/anticipos-por-pagar?desde=2026-01-01&hasta=${hasta}${extra}`,
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo.filas as { monto: string; aviso: string }[];
};
const avisoDe = async (hasta: string) => (await reporte(hasta)).find(({ monto }) => monto === '77.00')?.aviso;
const plazo = (valor: number) =>
  fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.anticipos.dias_por_pagar_para_avisar',
    valor,
  });

describe('el reporte de anticipos por pagar', () => {
  it('marca desde el cuarto día, filtra los atrasados y respeta otra cifra', async () => {
    const registrado = await cuenta.propietario.post('/api/planilla/anticipos', { trabajadorId, monto: '77.00' });
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    await comoPropietario(
      `update planilla.descuentos_programados set creado_en = '2026-07-01T18:00:00Z' where id = $1`,
      [registrado.cuerpo.descuento.id],
    );

    expect(await avisoDe('2026-07-04')).toBe('');
    expect(await avisoDe('2026-07-05')).toBe('Pasó el plazo para pagarlo');
    expect(await reporte('2026-07-04', '&soloAtrasados=true')).toEqual([]);
    expect(await reporte('2026-07-05', '&soloAtrasados=true')).toHaveLength(1);
    await plazo(10);
    expect(await avisoDe('2026-07-05')).toBe('');
    await plazo(3);
  });
});

describe('la corrección con Bancos activo', () => {
  it('no admite un anticipo entregado con el efectivo de un retiro', async () => {
    await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.retiros.separacion_de_funciones',
      valor: 'avisar',
    });
    const { chequeraId } = await cuentaConChequera(cuenta.propietario, 'Caja chica', '5000.00');
    const custodioUsuarioId = (await operadorDeLaCuenta(cuenta)).usuarioId;
    const anticipo = await cuenta.propietario.post('/api/planilla/anticipos', { trabajadorId, monto: '50.00' });
    const retiro = await cuenta.propietario.post(RUTA_DE_RETIROS, {
      forma: 'cheque',
      chequeraId,
      monto: '50.00',
      custodioUsuarioId,
    });
    expect(retiro.estado, JSON.stringify(retiro.cuerpo)).toBe(201);
    const ruta = `${RUTA_DE_RETIROS}/${retiro.cuerpo.id}/anticipos`;
    const id = anticipo.cuerpo.descuento.id as string;
    await cuenta.propietario.post(ruta, { descuentoId: id });
    const entregado = await cuenta.propietario.post(`${ruta}/${id}/entregar`, { constancia: 'firma' });
    expect(entregado.estado, JSON.stringify(entregado.cuerpo)).toBe(200);

    const respuesta = await anularPorError(cuenta.propietario, { descuentoId: id });

    expect(respuesta.cuerpo.error.codigo).toBe('registro_por_error_solo_en_deudas');
  });
});
