/**
 * CP-FI: la fecha de inicio no se mueve si, al nuevo corte, un saldo inicial ya no valdría lo que se cargó; y un pago
 * anterior a la fecha de inicio no se puede reaplicar a un saldo inicial.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { reaplicarPago } from './soporte/cuentas-por-pagar-pagos-cambios.js';
import type { ProveedorDePrueba } from './soporte/cuentas-por-pagar-contrasenas.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias } from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
let e: EscenarioDePagos;
let secuencia = 0;

const rutaCarga = () => `/api/empresas/${e.mundo.escenario.cuenta.empresaId}/carga-inicial`;
const fijar = (fechaDeInicio: string) => e.propietario().put(rutaCarga(), { fechaDeInicio });
const fechaActual = async () => (await e.propietario().get(rutaCarga())).cuerpo.fechaDeInicio;
const legible = (fecha: string) => fecha.split('-').reverse().join('/');

beforeAll(async () => {
  e = await EscenarioDePagos.preparar(entorno, 'cxpfechamov');
});

/** Un saldo inicial de Q700.00, autorizado y en su contraseña. */
async function saldoEnContrasena(proveedor: ProveedorDePrueba): Promise<string> {
  const creado = await e.propietario().post('/api/cuentas-por-pagar/saldos-iniciales', {
    proveedorId: proveedor.proveedorId,
    tipo: 'factura',
    serie: 'A',
    numero: `FI-${++secuencia}`,
    fechaEmision: haceDias(90),
    vencimiento: haceDias(50),
    total: '700.00',
    retenciones: '0.00',
    retencionesPorPracticar: '0.00',
    saldoPendiente: '700.00',
    referencia: 'CXP-0045',
    tieneActivoFijo: false,
  });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const id = await e.autorizar(creado.cuerpo.id, { yaCompletado: true });
  await e.contrasena(proveedor, [id]);
  return id;
}

async function pagarConCheque(proveedorId: string, cargoId: string, fecha: string) {
  const respuesta = await e.pagar(e.cheque(proveedorId, [{ cargoId, monto: '100.00' }], { fecha }));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

describe('cambiar la fecha de inicio con un saldo inicial pagado en parte', () => {
  it('no la mueve después del pago, dice desde cuándo y deja elegir esa fecha o una anterior', async () => {
    const proveedor = await e.mundo.unProveedor();
    await pagarConCheque(proveedor.proveedorId, await saldoEnContrasena(proveedor), haceDias(5));

    expect((await fijar(haceDias(10))).estado).toBe(200);
    const rechazada = await fijar(haceDias(3));

    expect(rechazada.estado, JSON.stringify(rechazada.cuerpo)).toBe(422);
    expect(rechazada.cuerpo.error.codigo).toBe('movimiento_anterior_al_nuevo_inicio');
    expect(rechazada.cuerpo.error.mensaje).toContain(`desde el ${legible(haceDias(5))}`);
    expect(rechazada.cuerpo.error.mensaje).toContain('Un movimiento anulado también cuenta');
    expect(await fechaActual()).toBe(haceDias(10));
    expect((await fijar(haceDias(5))).estado).toBe(200);
  });
});

describe('reaplicar un pago anterior a la fecha de inicio', () => {
  it('no deja pasarlo a un saldo inicial', async () => {
    const fijada = await fijar(haceDias(5));
    expect(fijada.estado, JSON.stringify(fijada.cuerpo)).toBe(200);
    const proveedor = await e.mundo.unProveedor();
    const libroId = await e.mundo.documentos.registrar({
      proveedorId: proveedor.proveedorId,
      nitEmisor: proveedor.nitEmisor,
      fechaEmision: haceDias(8),
      fechaRecepcion: haceDias(8),
      lineas: [{ conceptoId: e.mundo.escenario.conceptoId, total: '1120.00' }],
    });
    const delLibro = await e.autorizar((await e.mundo.documentos.fila(libroId))!.id);
    await e.contrasena(proveedor, [delLibro]);
    const pago = await pagarConCheque(proveedor.proveedorId, delLibro, haceDias(8));
    const saldo = await saldoEnContrasena(proveedor);

    const respuesta = await reaplicarPago(e.propietario(), pago.id, {
      motivo: 'Era del saldo inicial',
      aplicaciones: [{ cargoId: saldo, monto: '100.00' }],
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('fecha_de_pago_invalida');
    expect(respuesta.cuerpo.error.mensaje).toContain('no puede cubrir un saldo inicial');
  });
});
