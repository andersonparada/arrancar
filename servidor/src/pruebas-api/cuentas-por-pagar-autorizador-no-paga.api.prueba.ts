/**
 * AB-4: «quien autorizó no paga» (diseño de aprobaciones §3.8, Q-A3). Con la aprobación de Bancos encendida para el pago
 * (la variable de su forma y un monto que llega al primer nivel), quien autorizó un cargo no registra su pago: ni con
 * cheque, ni con nota de débito, ni ligando una nota que él mismo registró. Sin la variable o bajo el umbral, pasa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { EscenarioDePagos, RUTA_DE_PAGOS } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { conceptoGeneral } from './soporte/escenarios-de-bancos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDePagos;
let otraPersona: ClienteApi;

beforeAll(async () => {
  e = await EscenarioDePagos.preparar(entorno, 'cxpautorizadornopaga');
  otraPersona = await crearUsuarioConPermisos(entorno, e.mundo.escenario.cuenta, {
    nombres: 'Otra persona',
    apellidos: 'Paga',
    permisos: [
      'cuentas-por-pagar.pagos.ver',
      'cuentas-por-pagar.pagos.emitir',
      'cuentas-por-pagar.pagos.ligar-notas-de-debito',
    ],
  });
});

const encender = (valores: Record<string, unknown>) =>
  fijarAprobaciones(entorno, e.mundo.escenario.cuenta.empresaId, {
    ...SIN_APROBACIONES,
    niveles: NIVELES_DE_PRUEBA,
    ...valores,
  });

/** Una nota de débito de Bancos marcada para Cuentas por pagar, registrada por el propietario (con las variables apagadas). */
async function notaDelPropietario(monto: string): Promise<string> {
  await encender({ niveles: null });
  const creada = await e.propietario().post('/api/bancos/notas', {
    cuentaBancariaId: e.cuentaBancariaId,
    tipo: 'debito',
    fecha: HOY,
    monto,
    referencia: 'Débito del banco',
    beneficiario: 'Aseguradora Prueba',
    observaciones: null,
    marcarParaCuentasPorPagar: true,
    conceptoId: await conceptoGeneral(e.propietario()),
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id;
}

describe('pagar con cheque', () => {
  it('quien autorizó la factura no registra su pago con la aprobación encendida', async () => {
    await encender({ cheques: true });
    const { proveedor, cargo } = await e.proveedorConCargo('300.00');

    const respuesta = await e.pagar(e.cheque(proveedor.proveedorId, [{ cargoId: cargo, monto: '300.00' }]));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(403);
    expect(respuesta.cuerpo.error.codigo).toBe('autorizador_no_paga');
    expect(respuesta.cuerpo.error.mensaje).toContain('Usted autorizó la factura');
  });

  it('con la aprobación de cheques apagada, quien autorizó sí paga', async () => {
    await encender({ cheques: null, niveles: null });
    const { proveedor, cargo } = await e.proveedorConCargo('300.00');

    const respuesta = await e.pagar(e.cheque(proveedor.proveedorId, [{ cargoId: cargo, monto: '300.00' }]));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });

  it('con un monto bajo el primer nivel, quien autorizó sí paga', async () => {
    await encender({ cheques: true });
    const { proveedor, cargo } = await e.proveedorConCargo('100.00');

    const respuesta = await e.pagar(e.cheque(proveedor.proveedorId, [{ cargoId: cargo, monto: '100.00' }]));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });

  it('otra persona sí registra el pago de lo que autorizó el propietario', async () => {
    await encender({ cheques: true });
    const { proveedor, cargo } = await e.proveedorConCargo('300.00');

    const respuesta = await e.pagar(
      e.cheque(proveedor.proveedorId, [{ cargoId: cargo, monto: '300.00' }]),
      otraPersona,
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });

  it('con dos aprobadores la regla es la misma', async () => {
    await encender({ cheques: true });
    const { proveedor, cargo } = await e.proveedorConCargo('1500.00');

    const respuesta = await e.pagar(e.cheque(proveedor.proveedorId, [{ cargoId: cargo, monto: '1500.00' }]));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(403);
    expect(respuesta.cuerpo.error.codigo).toBe('autorizador_no_paga');
  });
});

describe('pagar con nota de débito', () => {
  it('quien autorizó la factura no registra su pago si las notas de débito piden aprobación', async () => {
    await encender({ notas_de_debito: true });
    const { proveedor, cargo } = await e.proveedorConCargo('300.00');

    const respuesta = await e.pagar(e.nota(proveedor.proveedorId, [{ cargoId: cargo, monto: '300.00' }]));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(403);
    expect(respuesta.cuerpo.error.codigo).toBe('autorizador_no_paga');
  });

  it('con solo los cheques encendidos, la nota de débito no cambia', async () => {
    await encender({ cheques: true });
    const { proveedor, cargo } = await e.proveedorConCargo('300.00');

    const respuesta = await e.pagar(e.nota(proveedor.proveedorId, [{ cargoId: cargo, monto: '300.00' }]));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });
});

describe('pagar ligando una nota ya registrada', () => {
  const ligar = (movimientoId: string, cuerpo: Record<string, unknown>, cliente: ClienteApi = e.propietario()) =>
    cliente.post(`${RUTA_DE_PAGOS}/ligar`, { forma: 'nota_ligada', movimientoId, ...cuerpo });

  it('quien registró la nota y autorizó la factura no las junta en un pago', async () => {
    const movimientoId = await notaDelPropietario('300.00');
    await encender({ notas_de_debito: true });
    const { proveedor, cargo } = await e.proveedorConCargo('300.00');

    const respuesta = await ligar(movimientoId, {
      proveedorId: proveedor.proveedorId,
      aplicaciones: [{ cargoId: cargo, monto: '300.00' }],
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(403);
    expect(respuesta.cuerpo.error.codigo).toBe('autorizador_no_paga');
  });

  it('si otra persona registra el pago de una nota del propietario, pasa', async () => {
    const movimientoId = await notaDelPropietario('300.00');
    await encender({ notas_de_debito: true });
    const { proveedor, cargo } = await e.proveedorConCargo('300.00');

    const respuesta = await ligar(
      movimientoId,
      { proveedorId: proveedor.proveedorId, aplicaciones: [{ cargoId: cargo, monto: '300.00' }] },
      otraPersona,
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });

  it('con las notas de débito sin aprobación, el propietario sí liga su nota', async () => {
    const movimientoId = await notaDelPropietario('300.00');
    await encender({ niveles: null });
    const { proveedor, cargo } = await e.proveedorConCargo('300.00');

    const respuesta = await ligar(movimientoId, {
      proveedorId: proveedor.proveedorId,
      aplicaciones: [{ cargoId: cargo, monto: '300.00' }],
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });
});
