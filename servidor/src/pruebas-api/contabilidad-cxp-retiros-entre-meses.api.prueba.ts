/**
 * PL-CHQ-b: un retiro de Cuentas por pagar cuyo pago en efectivo se anuló en otro mes. Las dos partidas se deshacen en el
 * mes de la anulación: el retiro lleva inverso y al cierre de cada mes Bancos cuadra con el Mayor y el efectivo queda en 0.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { pagoEnEfectivo, repartirBien, unRetiro } from './soporte/cuentas-por-pagar-efectivo.js';
import { anularPago, inversoDe } from './soporte/cuentas-por-pagar-pagos-cambios.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import {
  chequeDelRetiro,
  registrarRetiro,
  retiroConNota,
  retiroEnBase,
  RUTA_DE_RETIROS,
} from './soporte/cuentas-por-pagar-retiros.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { enlazarRol, iniciarContabilidad, MODULOS_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import { fotografiarCortes } from './soporte/saldos-por-corte.js';

const entorno = usarEntornoApi();
const EN_ENERO = '2026-01-15';
const MISMA_FECHA = '/api/configuracion/bancos.anulaciones.misma_fecha';

let e: EscenarioDePagos;
let cuentas: { cuentaBancariaId: string; banco: string; efectivo: string };

beforeAll(async () => {
  e = await EscenarioDePagos.conModulos({ entorno, usuario: 'entremesescxp', fiscal: {}, modulos: MODULOS_DE_HECHOS });
  const { escenario } = e.mundo;
  await fijarElInicioDeLaEmpresa(escenario.cuenta, '2026-01-01');
  await iniciarContabilidad(escenario);
  Object.assign(e.mundo.documentos, { emision: '2026-01-10' });
  const detalle = (codigo: string, nombre: string) => crearCuentaDeDetalle(e.propietario(), { codigo, nombre });
  cuentas = {
    cuentaBancariaId: e.cuentaBancariaId,
    banco: await detalle('1.4', 'Banco de pagos'),
    efectivo: await detalle('1.5', 'Efectivo para pagos'),
  };
  await enlazarRol(escenario, { rol: 'cuenta_bancaria', llave: e.cuentaBancariaId, cuentaId: cuentas.banco });
  await enlazarRol(escenario, { rol: 'efectivo_para_pagos', llave: null, cuentaId: cuentas.efectivo });
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: escenario.cuenta.empresaId });
});

async function retiroPagadoEnEnero(forma: 'cheque' | 'nota') {
  const { proveedor, cargo } = await e.proveedorConCargo();
  const retiro =
    forma === 'cheque'
      ? await unRetiro(e, '500.00', { fecha: EN_ENERO })
      : await registrarRetiro(e.propietario(), retiroConNota(e, '500.00', { fecha: EN_ENERO }));
  const reparto = await repartirBien(e.propietario(), retiro.id, [
    pagoEnEfectivo(proveedor.proveedorId, [{ cargoId: cargo, monto: '500.00' }], { fecha: EN_ENERO }),
  ]);
  return { retiro, pagoId: reparto.pagos[0].id as string };
}

const anularRetiro = (id: string, cuerpo: Record<string, unknown> = {}) =>
  e.propietario().post(`${RUTA_DE_RETIROS}/${id}/anular`, { motivo: 'Se sacó por error', ...cuerpo });

async function conMismaFecha(valor: boolean, accion: () => Promise<void>) {
  if (valor) await entorno.soporte.put(MISMA_FECHA, { nivel: 'empresa', valor, motivo: 'Prueba' });
  try {
    await accion();
  } finally {
    if (valor) await entorno.soporte.delete(`${MISMA_FECHA}?nivel=empresa&motivo=Prueba`);
  }
}

describe('el pago en efectivo se anuló en otro mes que el suyo', () => {
  it.each([
    ['cheque', false],
    ['cheque', true],
    ['nota', false],
    ['nota', true],
  ] as const)('retiro con %s (misma_fecha %s): el retiro se deshace con inverso de hoy', async (forma, mismaFecha) => {
    const comprobar = await fotografiarCortes(cuentas);
    const { retiro, pagoId } = await retiroPagadoEnEnero(forma);
    expect((await anularPago(e.propietario(), pagoId)).estado).toBe(200);

    await conMismaFecha(mismaFecha, async () => {
      const anulado = await anularRetiro(retiro.id);
      expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    });

    expect((await inversoDe(retiro.movimiento.id))?.fecha).toBe(HOY);
    expect(await retiroEnBase(retiro.id)).toMatchObject({ fecha_de_anulacion: HOY });
    const [enero] = await comprobar();
    expect(enero).toMatchObject({ bancos: -50_000, efectivo: 0 });
  });

  it('no acepta una fecha anterior a la anulación del pago', async () => {
    const { retiro, pagoId } = await retiroPagadoEnEnero('cheque');
    await anularPago(e.propietario(), pagoId);

    const respuesta = await anularRetiro(retiro.id, { fecha: '2026-02-10' });

    expect(respuesta.cuerpo.error?.codigo).toBe('retiro_anulado_antes_que_sus_pagos');
    expect(await inversoDe(retiro.movimiento.id)).toBeUndefined();
  });

  it('desde Bancos no se anula sin inverso: se pide hacerlo desde Cuentas por pagar', async () => {
    const { retiro, pagoId } = await retiroPagadoEnEnero('cheque');
    await anularPago(e.propietario(), pagoId);
    const chequeId = await chequeDelRetiro(retiro.id);

    const respuesta = await e.propietario().post(`/api/bancos/cheques/${chequeId}/anular`, { motivo: 'Desde Bancos' });

    expect(respuesta.cuerpo.error?.codigo).toBe('retiro_anulado_antes_que_sus_pagos');
    expect(await retiroEnBase(retiro.id)).toMatchObject({ estado: 'abierto' });
  });
});
