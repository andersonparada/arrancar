/** Vender con certificador y devolver de esa venta (FEL-C11): lo que comparten sus pruebas. */
import { expect } from 'vitest';
import { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { trabajar } from './ventas-anular-certificada.soporte.js';
import {
  prepararConCertificador,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { autorizarDevolucion, pedidoDeDevolucion } from './ventas-con-devolucion.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

export const conCertificador = (ventaId: string) => `${VENTAS}/${ventaId}/devolucion-con-certificador`;

export function usarDevolucionesCertificadas(entorno: EntornoApi) {
  let e: EscenarioConCertificador;
  let motor: MotorDePrueba;

  async function preparar(nombre: string) {
    e = await prepararConCertificador(entorno, nombre);
    for (const accion of ['devolver', 'anular-devolucion']) {
      await comoPropietario(
        'insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) select $1, id, $3 from core.usuarios where usuario = $2',
        [e.cuenta.cuentaId, e.usuarioDelEncargado, `cuentas-por-cobrar.ventas.${accion}`],
      );
    }
    return e;
  }

  async function vender(cambios: Record<string, unknown> = {}) {
    const respuesta = await venderCertificada(e, cambios);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    await trabajar(motor);
    const { id, lineas } = respuesta.cuerpo;
    return { id: id as string, lineaId: lineas[0].id as string };
  }

  const enEfectivo = () => ({ destino: 'entregar', medioId: e.medios.efectivo, recibidoPor: 'Juan Pérez' });
  const pedido = (lineaId: string, cantidad: string, cambios: Record<string, unknown> = enEfectivo()) =>
    pedidoDeDevolucion([{ lineaId, cantidad }], cambios);

  return {
    preparar,
    vender,
    pedido,
    motorNuevo: () => (motor = new MotorDePrueba()),
    trabajar: () => trabajar(motor),
    aNit: () => vender({ clienteId: e.clienteId }),
    deTres: () =>
      vender({
        lineas: [{ productoId: e.maizId, cantidad: '3' }],
        pagos: [{ medioId: e.medios.efectivo, monto: '336.00' }],
      }),
    async devolver(ventaId: string, cuerpo: Record<string, unknown>) {
      const autorizacionId = await autorizarDevolucion(e, ventaId, { pedido: cuerpo, quien: e.dueno });
      return e.dueno.post(conCertificador(ventaId), { ...cuerpo, autorizacionId });
    },
  };
}
