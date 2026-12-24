/**
 * PL-CHQ: anular desde Planilla lo que salió por Bancos deshace su partida como Bancos lo anuló. Un cheque de un mes abierto
 * se anula sin movimiento inverso y «nunca existió»: su partida se cancela y ningún corte la conserva. Con inverso (la nota
 * de una transferencia) se reversa con la fecha del inverso.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { inversoDe } from './soporte/cuentas-por-pagar-pagos-cambios.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { consultar, haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { fotografiarCortes } from './soporte/saldos-por-corte.js';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';
import {
  RUTA_DE_PAGOS,
  RUTA_DE_RETIROS,
  PERMISOS_DE_PAGOS,
  darCuentaBancaria,
  fijarTopeDeRetiros,
  fijarVariableDePlanilla,
  planillaAprobada,
} from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de anulaciones en Bancos';
const BORRAR_CIFRA = `delete from planilla.parametros_legales where fuente = '${FUENTE}'`;
const MOTIVO = 'El cheque se emitió por error';
/** Un mes anterior al de hoy: es donde se ve si la partida se canceló o solo se reversó hoy. */
const EL_MES_PASADO = haceDias(40);

const [ANIO, MES] = EL_MES_PASADO.split('-').map(Number);
/** El cierre de aquel mes. */
const FIN_DE_ESE_MES = new Date(Date.UTC(ANIO!, MES!, 0)).toISOString().slice(0, 10);

let c: ContabilidadDePlanilla;
let custodioId: string;
let semana = 0;

afterAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
});

beforeAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  c = await prepararContabilidadDePlanilla(entorno, { nombre: 'Anulaciones en bancos', usuario: 'anulacionesbanco' });
  await c.enlazar('prestamos_y_deudas_de_empleados', null, c.cuentas.deudas);
  const efectivo = await crearCuentaDeDetalle(c.cuenta.propietario, { codigo: '1.8', nombre: 'Efectivo de planilla' });
  await c.enlazar('efectivo_para_planilla', null, efectivo);
  const configurar = (clave: string, valor: string) =>
    fijarVariableDePlanilla(entorno, c.cuenta.empresaId, { clave, valor });
  await configurar('planilla.anticipos.separacion_de_funciones', 'avisar');
  await configurar('planilla.descuentos.forma_de_reintegro', 'por_bancos');
  await fijarTopeDeRetiros(entorno, c.cuenta.empresaId, 'sin_tope');
  custodioId = await crearCustodio();
});

async function crearCustodio(): Promise<string> {
  await crearUsuarioConPermisos(entorno, c.cuenta, {
    nombres: 'Custodio',
    apellidos: 'Del efectivo',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.pagos.ver', 'planilla.pagos.pagar'],
  });
  const [fila] = await consultar<{ id: string }>(
    `select id from core.usuarios where nombres = 'Custodio' and apellidos = 'Del efectivo'`,
  );
  return fila!.id;
}

const pedir = async (ruta: string, cuerpo: unknown) => {
  const respuesta = await c.cuenta.propietario.post(ruta, cuerpo);
  expect(respuesta.estado, `${ruta}: ${JSON.stringify(respuesta.cuerpo)}`).toBeLessThan(300);
  return respuesta.cuerpo;
};

/** Debe menos Haber del banco hasta esa fecha, en centavos. */
async function bancoAl(corte: string): Promise<number> {
  const [fila] = await consultar<{ saldo: string }>(
    `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as saldo
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where l.cuenta_id = $1 and p.estado = 'contabilizada' and p.fecha <= $2`,
    [c.cuentas.banco, corte],
  );
  return Number(fila!.saldo);
}

const cortes = async () => ({ elMesPasado: await bancoAl(EL_MES_PASADO), hoy: await saldoDeLaCuenta(c.cuentas.banco) });

/** Bancos y el Mayor cambian lo mismo al cierre de aquel mes y hoy. */
const compararConBancos = () =>
  fotografiarCortes({
    cuentaBancariaId: c.cuentaBancariaId,
    banco: c.cuentas.banco,
    cortes: [FIN_DE_ESE_MES, HOY],
  });

const nuevaPlanilla = () =>
  planillaAprobada(c.cuenta, { escenario: c.escenario, semana: semana++, aprobador: c.aprobador });

const chequeDe = (reciboId: string) =>
  pedir(`${RUTA_DE_PAGOS}/cheques`, {
    cheques: [{ reciboId, chequeraId: c.chequeraId }],
    fecha: EL_MES_PASADO,
  });

describe('un cheque de un mes abierto que Bancos anula sin movimiento inverso', () => {
  it('el pago de sueldos: la partida se cancela y ningún mes conserva la salida del banco', async () => {
    const { reciboId, netoCentavos } = await nuevaPlanilla();
    const antes = await cortes();
    const comprobar = await compararConBancos();
    const [pago] = await chequeDe(reciboId);
    expect(await bancoAl(EL_MES_PASADO)).toBe(antes.elMesPasado - netoCentavos);

    await pedir(`${RUTA_DE_PAGOS}/${pago.id}/anular`, { motivo: MOTIVO });

    expect(await inversoDe(pago.movimientoId)).toBeUndefined();
    expect(await cortes()).toEqual(antes);
    await comprobar();
  });

  it('el retiro de efectivo', async () => {
    const antes = await cortes();
    const comprobar = await compararConBancos();
    const retiro = await pedir(RUTA_DE_RETIROS, {
      forma: 'cheque',
      chequeraId: c.chequeraId,
      monto: '500.00',
      custodioUsuarioId: custodioId,
      fecha: EL_MES_PASADO,
    });
    expect(await bancoAl(EL_MES_PASADO)).toBe(antes.elMesPasado - 50_000);

    await pedir(`${RUTA_DE_RETIROS}/${retiro.id}/anular`, { motivo: MOTIVO });

    expect(await cortes()).toEqual(antes);
    await comprobar();
  });

  it('el anticipo de salario', async () => {
    const antes = await cortes();
    const comprobar = await compararConBancos();
    const { descuento } = await pedir('/api/planilla/anticipos', {
      trabajadorId: c.escenario.trabajadorId,
      monto: '400.00',
      forma: 'cheque',
      chequeraId: c.chequeraId,
      fecha: EL_MES_PASADO,
    });
    expect(await bancoAl(EL_MES_PASADO)).toBe(antes.elMesPasado - 40_000);

    await pedir(`${RUTA_DE_DESCUENTOS}/${descuento.id}/anular`, { motivo: MOTIVO });

    expect(await cortes()).toEqual(antes);
    await comprobar();
  });

  it('el reintegro de lo descontado de más', async () => {
    const deuda = prestamoDe(c.escenario, { clase: 'deuda_con_el_patrono', cuota: '100.00', montoTotal: '1000.00' });
    const { id } = await crearDescuento(c.cuenta.propietario, deuda);
    await nuevaPlanilla();
    const antes = await cortes();
    const comprobar = await compararConBancos();
    const reintegro = await pedir(`${RUTA_DE_DESCUENTOS}/${id}/reintegros`, {
      monto: '50.00',
      motivo: 'Se descontó de más en la planilla',
      forma: 'cheque',
      chequeraId: c.chequeraId,
      fecha: EL_MES_PASADO,
    });
    expect(await bancoAl(EL_MES_PASADO)).toBe(antes.elMesPasado - 5_000);

    await pedir(`${RUTA_DE_DESCUENTOS}/${id}/reintegros/${reintegro.id}/anular`, { motivo: MOTIVO });

    expect(await cortes()).toEqual(antes);
    await comprobar();
  });
});

describe('con movimiento inverso', () => {
  it('anular una transferencia reversa con la fecha del inverso y conserva la salida en su mes', async () => {
    await darCuentaBancaria(c.cuenta, c.escenario.trabajadorId);
    const { reciboId, netoCentavos } = await nuevaPlanilla();
    const antes = await cortes();
    const comprobar = await compararConBancos();
    const pago = await pedir(`${RUTA_DE_PAGOS}/transferencia`, {
      reciboIds: [reciboId],
      cuentaBancariaId: c.cuentaBancariaId,
      fecha: EL_MES_PASADO,
    });
    const { movimientoId, id } = pago;

    await pedir(`${RUTA_DE_PAGOS}/${id}/anular`, { motivo: MOTIVO, fecha: HOY });

    const inverso = await inversoDe(movimientoId);
    expect(inverso).toBeDefined();
    expect(inverso!.fecha).toBe(HOY);
    expect(await bancoAl(EL_MES_PASADO)).toBe(antes.elMesPasado - netoCentavos);
    expect(await saldoDeLaCuenta(c.cuentas.banco)).toBe(antes.hoy);
    await comprobar();
  });
});
