/**
 * AP-4b: las órdenes `bancos.ligar_pago_sustituto_de_apertura` y `bancos.desligar_pago_sustituto_de_apertura` (diseño
 * CP-AP §2.7): el movimiento con que se pagó la factura de un cheque de apertura anulado pasa a ser de la decisión de
 * Cuentas por pagar, con el concepto `pago_a_proveedor`, y se puede desligar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/bancos.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { chequeDeLaPartida } from './soporte/anulaciones-de-apertura.js';
import { empresaConInicio } from './soporte/apertura-por-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { conceptoGeneral } from './soporte/escenarios-de-bancos.js';
import { type CuentaDePrueba } from './soporte/escenarios.js';
import {
  auditoriaDe,
  MODULOS_CON_CUENTAS_POR_PAGAR,
  movimientoDe,
  operadorDeLaCuenta,
} from './soporte/ordenes-de-bancos.js';
import { cuentaConPosfechado, nuevoOrigen } from './soporte/ordenes-de-cheque-de-apertura.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let operador: Operador;
const usuario = () => cuenta.propietario;

const ligar = (movimientoId: string, cambios: { origen?: ReturnType<typeof nuevoOrigen>; monto?: number } = {}) =>
  mediador.enviar(operador, 'bancos.ligar_pago_sustituto_de_apertura', {
    origen: cambios.origen ?? nuevoOrigen(),
    movimientoId,
    montoEsperadoCentavos: cambios.monto ?? 5000,
  });
const desligar = (movimientoId: string, origen: ReturnType<typeof nuevoOrigen>, motivo = 'Se decidió otra cosa') =>
  mediador.enviar(operador, 'bancos.desligar_pago_sustituto_de_apertura', { origen, movimientoId, motivo });

/** Una nota de débito de Q50.00 del 15 de febrero (posterior al corte) en una cuenta con carga inicial. */
async function notaDeDebito(cambios: { fecha?: string; monto?: string } = {}) {
  const { cuentaId } = await cuentaConPosfechado(usuario());
  const creada = await usuario().post('/api/bancos/notas', {
    tipo: 'debito',
    fecha: cambios.fecha ?? '2026-02-15',
    monto: cambios.monto ?? '50.00',
    referencia: 'Pago de factura',
    beneficiario: 'Proveedor Uno',
    cuentaBancariaId: cuentaId,
    conceptoId: await conceptoGeneral(usuario()),
    observaciones: null,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

/** Deja un reparto viejo en el movimiento, como el de una nota que estuvo marcada. */
async function ponerDesglose(movimientoId: string): Promise<void> {
  await comoPropietario(
    `insert into bancos.desglose_de_movimientos (empresa_id, movimiento_id, concepto_id, monto)
     select empresa_id, id, concepto_id, monto from bancos.movimientos where id = $1`,
    [movimientoId],
  );
}

const cuantasLineas = async (movimientoId: string): Promise<number> =>
  Number(
    (
      await comoPropietario<{ n: string }>(
        'select count(*) as n from bancos.desglose_de_movimientos where movimiento_id = $1',
        [movimientoId],
      )
    )[0]?.n ?? 0,
  );

beforeAll(async () => {
  cuenta = await empresaConInicio(entorno, {
    nombre: 'Pagos sustitutos de apertura',
    usuario: 'propietariosustituto',
    modulos: MODULOS_CON_CUENTAS_POR_PAGAR,
  });
  operador = await operadorDeLaCuenta(cuenta);
});

describe('bancos.ligar_pago_sustituto_de_apertura', () => {
  it('pone el origen y el concepto pago_a_proveedor, no toca monto ni fecha y deja la auditoría', async () => {
    const movimientoId = await notaDeDebito();
    const antes = await movimientoDe(usuario(), movimientoId);
    const pedido = nuevoOrigen();

    const respuesta = await ligar(movimientoId, { origen: pedido });

    expect(respuesta).toMatchObject({
      fecha: '2026-02-15',
      montoCentavos: 5000,
      cuentaBancariaId: antes.cuentaBancariaId,
      avisos: [],
    });
    expect(await movimientoDe(usuario(), movimientoId)).toMatchObject({
      moduloDeOrigen: 'cuentas-por-pagar',
      documentoDeOrigenId: pedido.documentoId,
      conceptoNombre: 'Pago a proveedores',
      monto: antes.monto,
      fecha: antes.fecha,
      puedeEliminar: false,
      puedeReclasificar: false,
    });
    expect(await auditoriaDe(movimientoId)).toEqual([
      {
        accion: 'corregir',
        recurso: 'bancos.cheques',
        motivo: `Ligado como pago sustituto de la decisión ${pedido.documentoId} de Cuentas por pagar`,
      },
    ]);
  });

  it('un monto distinto del cheque anulado liga con aviso', async () => {
    const movimientoId = await notaDeDebito();

    const respuesta = await ligar(movimientoId, { monto: 10000 });

    expect(respuesta.avisos).toEqual([expect.objectContaining({ codigo: 'monto_distinto_del_pago_sustituto' })]);
    expect((await movimientoDe(usuario(), movimientoId)).moduloDeOrigen).toBe('cuentas-por-pagar');
  });

  it('uno que ya tiene origen se rechaza y nada cambia', async () => {
    const movimientoId = await notaDeDebito();
    await ligar(movimientoId);

    await expect(ligar(movimientoId)).rejects.toMatchObject({ codigo: 'pago_sustituto_con_origen' });
    expect(await auditoriaDe(movimientoId)).toHaveLength(1);
  });

  it('una nota marcada para Cuentas por pagar se rechaza y nada cambia', async () => {
    const movimientoId = await notaDeDebito();
    const marcada = await usuario().post(`/api/bancos/notas/${movimientoId}/marcar`, {});
    expect(marcada.estado, JSON.stringify(marcada.cuerpo)).toBeLessThan(300);

    const antes = (await auditoriaDe(movimientoId)).length;

    await expect(ligar(movimientoId)).rejects.toMatchObject({ codigo: 'pago_sustituto_marcado' });
    expect((await movimientoDe(usuario(), movimientoId)).moduloDeOrigen).toBeNull();
    expect(await auditoriaDe(movimientoId)).toHaveLength(antes);
  });

  it('un posfechado de la carga inicial no es pago sustituto', async () => {
    const { movimientoId } = await cuentaConPosfechado(usuario());

    await expect(ligar(movimientoId)).rejects.toMatchObject({ codigo: 'pago_sustituto_no_ligable' });
  });

  it('un crédito no es pago sustituto', async () => {
    const { cuentaId } = await cuentaConPosfechado(usuario());
    const creada = await usuario().post('/api/bancos/notas', {
      tipo: 'credito',
      fecha: '2026-02-15',
      monto: '50.00',
      referencia: 'Reintegro',
      beneficiario: 'Proveedor Uno',
      cuentaBancariaId: cuentaId,
      conceptoId: await conceptoGeneral(usuario()),
      observaciones: null,
    });

    await expect(ligar(creada.cuerpo.id as string)).rejects.toMatchObject({ codigo: 'pago_sustituto_no_ligable' });
  });

  it('uno anterior al corte no es pago sustituto', async () => {
    const movimientoId = await notaDeDebito();
    await comoPropietario(`update bancos.movimientos set fecha = '2025-12-20' where id = $1`, [movimientoId]);

    await expect(ligar(movimientoId)).rejects.toMatchObject({ codigo: 'pago_sustituto_no_ligable' });
  });

  it('uno anulado no es pago sustituto', async () => {
    const { movimientoId } = await cuentaConPosfechado(usuario());
    const chequeId = await chequeDeLaPartida(movimientoId);
    await usuario().post(`/api/bancos/cheques/${chequeId}/anular`, { motivo: 'Error' });
    const anulado = await notaDeDebito();
    const baja = await usuario().post(`/api/bancos/notas/${anulado}/anular`, { motivo: 'Error', fecha: '2026-02-16' });
    expect(baja.estado).toBe(200);

    await expect(ligar(movimientoId)).rejects.toMatchObject({ codigo: 'pago_sustituto_no_ligable' });
    await expect(ligar(anulado)).rejects.toMatchObject({ codigo: 'pago_sustituto_no_ligable' });
  });

  it('con Cuentas por pagar apagado se rechaza', async () => {
    const movimientoId = await notaDeDebito();

    await expect(
      mediador.enviar(operador, 'bancos.ligar_pago_sustituto_de_apertura', {
        origen: { modulo: 'modulo-apagado', documentoId: crypto.randomUUID() },
        movimientoId,
        montoEsperadoCentavos: 5000,
      }),
    ).rejects.toBeInstanceOf(Error);
    expect((await movimientoDe(usuario(), movimientoId)).moduloDeOrigen).toBeNull();
  });

  it('ya ligado no se corrige ni se elimina en Bancos', async () => {
    const movimientoId = await notaDeDebito();
    await ligar(movimientoId);

    const eliminado = await usuario().delete(`/api/bancos/notas/${movimientoId}`, { motivo: 'Error' });

    expect(eliminado.estado).toBeGreaterThanOrEqual(400);
    expect((await movimientoDe(usuario(), movimientoId)).moduloDeOrigen).toBe('cuentas-por-pagar');
  });
});

describe('el reparto viejo del movimiento', () => {
  it('ligar y desligar quitan el desglose', async () => {
    const movimientoId = await notaDeDebito();
    const pedido = nuevoOrigen();
    await ponerDesglose(movimientoId);
    await ligar(movimientoId, { origen: pedido });
    expect(await cuantasLineas(movimientoId)).toBe(0);

    await ponerDesglose(movimientoId);
    await desligar(movimientoId, pedido);
    expect(await cuantasLineas(movimientoId)).toBe(0);
  });
});

describe('bancos.desligar_pago_sustituto_de_apertura', () => {
  it('quita el origen, lo deja sin clasificar, audita con el motivo y se puede ligar otra vez', async () => {
    const movimientoId = await notaDeDebito();
    const pedido = nuevoOrigen();
    await ligar(movimientoId, { origen: pedido });

    const respuesta = await desligar(movimientoId, pedido);

    expect(respuesta.conceptoId).toEqual(expect.any(String));
    expect(await movimientoDe(usuario(), movimientoId)).toMatchObject({
      moduloDeOrigen: null,
      documentoDeOrigenId: null,
      conceptoNombre: 'Sin clasificar',
    });
    const rastro = await auditoriaDe(movimientoId);
    expect(rastro).toHaveLength(2);
    expect(rastro[1]).toMatchObject({ accion: 'corregir', motivo: expect.stringContaining('Se decidió otra cosa') });
    await expect(ligar(movimientoId)).resolves.toMatchObject({ avisos: [] });
  });

  it('desligar de otra decisión, o un movimiento suelto, se rechaza', async () => {
    const ligado = await notaDeDebito();
    const suelto = await notaDeDebito();
    await ligar(ligado);

    await expect(desligar(ligado, nuevoOrigen())).rejects.toMatchObject({
      codigo: 'origen_del_movimiento_no_coincide',
    });
    await expect(desligar(suelto, nuevoOrigen())).rejects.toMatchObject({
      codigo: 'origen_del_movimiento_no_coincide',
    });
    expect((await movimientoDe(usuario(), ligado)).moduloDeOrigen).toBe('cuentas-por-pagar');
  });

  it('sin motivo se rechaza', async () => {
    const movimientoId = await notaDeDebito();
    const pedido = nuevoOrigen();
    await ligar(movimientoId, { origen: pedido });

    await expect(desligar(movimientoId, pedido, '   ')).rejects.toBeInstanceOf(Error);
    expect((await movimientoDe(usuario(), movimientoId)).moduloDeOrigen).toBe('cuentas-por-pagar');
  });
});
