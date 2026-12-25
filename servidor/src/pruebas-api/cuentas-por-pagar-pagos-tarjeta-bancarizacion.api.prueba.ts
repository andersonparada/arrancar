/**
 * TC-5: lo pagado con tarjeta cuenta como pago bancario del mes al proveedor y lleva el mes al umbral de la
 * bancarización (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` §4.6).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { pagoEnEfectivo, repartirBien, repartirMal, unRetiro } from './soporte/cuentas-por-pagar-efectivo.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { crearTarjeta, cuerpoDeTarjeta } from './soporte/cuentas-por-pagar-tarjeta.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDePagos;
let tarjetaId = '';
let sinExcepcion: ClienteApi;

beforeAll(async () => {
  e = await EscenarioDePagos.preparar(entorno, 'cxptarjetabanc');
  await e.fondear('200000.00');
  tarjetaId = await crearTarjeta(e);
  sinExcepcion = await crearUsuarioConPermisos(entorno, e.mundo.escenario.cuenta, {
    nombres: 'Sin excepción',
    apellidos: 'Tarjeta',
    permisos: ['cuentas-por-pagar.retiros.ver', 'cuentas-por-pagar.pagos.pagar-en-efectivo'],
  });
});

describe('la tarjeta y la bancarización del mes', () => {
  it('lo pagado con tarjeta lleva el mes al umbral y bloquea el efectivo que lo pasa', async () => {
    const proveedor = await e.mundo.unProveedor();
    const [uno, dos] = [await e.cargoAutorizado(proveedor, '20000.00'), await e.cargoAutorizado(proveedor, '15000.00')];
    await e.contrasena(proveedor, [uno, dos]);
    const conTarjeta = await e.pagar(
      cuerpoDeTarjeta({
        proveedorId: proveedor.proveedorId,
        cuentaBancariaId: tarjetaId,
        aplicaciones: [{ cargoId: uno, monto: '19000.00' }],
      }),
    );
    expect(conTarjeta.estado, JSON.stringify(conTarjeta.cuerpo)).toBe(201);
    const retiro = await unRetiro(e, '20000.00');

    const error = await repartirMal(sinExcepcion, retiro.id, {
      pagos: [pagoEnEfectivo(proveedor.proveedorId, [{ cargoId: dos, monto: '14000.00' }])],
      estado: 422,
      codigo: 'efectivo_sobre_el_umbral',
    });

    // Lo entregado más lo retenido del documento pagado en efectivo.
    expect(error.mensaje).toContain('llega a Q33,241.07');
  });

  it('con menos de lo que lleva al umbral, el efectivo después de la tarjeta pasa', async () => {
    const proveedor = await e.mundo.unProveedor();
    const [uno, dos] = [await e.cargoAutorizado(proveedor, '20000.00'), await e.cargoAutorizado(proveedor, '15000.00')];
    await e.contrasena(proveedor, [uno, dos]);
    await e.pagar(
      cuerpoDeTarjeta({
        proveedorId: proveedor.proveedorId,
        cuentaBancariaId: tarjetaId,
        aplicaciones: [{ cargoId: uno, monto: '19000.00' }],
      }),
    );
    const retiro = await unRetiro(e, '20000.00');

    const respuesta = await repartirBien(sinExcepcion, retiro.id, [
      pagoEnEfectivo(proveedor.proveedorId, [{ cargoId: dos, monto: '5000.00' }]),
    ]);

    expect(respuesta.pagos).toHaveLength(1);
    expect(respuesta.pagos[0].motivoSinBancarizar).toBeNull();
  });
});
