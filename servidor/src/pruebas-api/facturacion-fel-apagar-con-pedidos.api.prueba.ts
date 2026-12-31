/**
 * FEL-C14: el pedido con certificador sin entregar y la venta que rechazó el certificador impiden volver al portal o
 * apagar módulos, que es cuando ya no habría cómo resolverlos. Las pruebas van en orden.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { CONEXIONES } from './facturacion-fel.soporte.js';
import { MotorDePrueba, vaciarSolicitudes } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darPorEntregadas, trabajar } from './ventas-anular-certificada.soporte.js';
import {
  prepararConCertificador,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const MODULOS = ['facturacion-fel', 'cuentas-por-cobrar', 'libro-de-ventas'];
let e: EscenarioConCertificador;
let motor: MotorDePrueba;
let nit: string;
let pedidoId: string;

const volverAlPortal = () => e.cuenta.propietario.post(`${CONEXIONES}/${e.conexionId}/volver-al-portal`, {});
const apagar = (modulo: string) =>
  entorno.soporte.delete(`/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/${modulo}`);

async function vender(cambios: Record<string, unknown>): Promise<string> {
  const respuesta = await venderCertificada(e, { clienteId: e.clienteId, ...cambios });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id;
}

async function exigirQueNoSeApague(): Promise<void> {
  for (const modulo of MODULOS) {
    const respuesta = await apagar(modulo);
    expect(respuesta.estado, modulo).toBeGreaterThanOrEqual(400);
    expect(respuesta.cuerpo.error.mensaje, modulo).toContain('pedidos con certificador sin entregar');
  }
}

beforeAll(async () => {
  await vaciarSolicitudes();
  e = await prepararConCertificador(entorno, 'apagaconpedidos');
  motor = new MotorDePrueba();
  const [conexion] = await comoPropietario<{ nit_del_emisor: string }>(
    'select nit_del_emisor from facturacion_fel.conexiones where id = $1',
    [e.conexionId],
  );
  nit = conexion!.nit_del_emisor;
  pedidoId = await vender({
    ...{ entrega: 'pendiente', anticipo: { naturaleza: 'bien' } },
    pagos: [{ medioId: e.medios.efectivo, monto: '500.00' }],
  });
});

describe('con un pedido sin entregar', () => {
  it('dice cuántos hay y no deja volver al portal', async () => {
    const situacion = await e.cuenta.propietario.get(`${CONEXIONES}/${e.conexionId}/cambio`);

    expect(situacion.cuerpo.pedidosSinEntregar, JSON.stringify(situacion.cuerpo)).toBe(1);
    const volver = await volverAlPortal();
    expect(volver.cuerpo.error?.codigo, JSON.stringify(volver.cuerpo)).toBe('conexion_no_disponible');
  });

  it('no apaga Factura electrónica, Ventas ni el Libro', async () => {
    await exigirQueNoSeApague();
  });
});

describe('con una venta que rechazó el certificador', () => {
  it('entregado el pedido se vuelve al portal, pero la rechazada sigue impidiendo apagar', async () => {
    const entregado = await e.dueno.post(`${VENTAS}/${pedidoId}/entregar`, {
      pagos: [{ medioId: e.medios.efectivo, monto: '620.00' }],
    });
    expect(entregado.estado, JSON.stringify(entregado.cuerpo)).toBe(200);
    await trabajar(motor);
    await vender({});
    motor.certificador.elegirRespuesta(nit, 'rechaza');
    await trabajar(motor);
    await darPorEntregadas();

    expect((await volverAlPortal()).estado).toBe(204);
    await exigirQueNoSeApague();
  });

  it('cerrar la conexión la cuenta: con ella cerrada no habría por dónde corregirla', async () => {
    const respuesta = await e.cuenta.propietario.post(`${CONEXIONES}/${e.conexionId}/cerrar`, {});

    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe(
      'conexion_con_rechazadas_sin_resolver',
    );
  });

  it('se corrige y sale por la conexión que quedó solo para consultar; después ya se puede cerrar', async () => {
    const [rechazada] = await comoPropietario<{ documento_dueno_id: string }>(
      `select documento_dueno_id from facturacion_fel.solicitudes where empresa_id = $1 and estado = 'rechazada'`,
      [e.cuenta.empresaId],
    );
    motor.certificador.elegirRespuesta(nit, 'certifica');

    const corregida = await e.dueno.post(`${VENTAS}/${rechazada!.documento_dueno_id}/corregir-factura`, {});
    expect(corregida.estado, JSON.stringify(corregida.cuerpo)).toBeLessThan(300);
    await trabajar(motor);
    await darPorEntregadas();

    expect((await e.cuenta.propietario.post(`${CONEXIONES}/${e.conexionId}/cerrar`, {})).estado).toBe(204);
  });
});
