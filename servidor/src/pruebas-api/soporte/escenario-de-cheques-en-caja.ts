/**
 * Lo que comparten las pruebas de los cheques recibidos en caja: la empresa con cartera, caja y Bancos, los cargos, el
 * pago con cheque, el rechazo y el cierre de un turno.
 */
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { P, prepararVentas, TURNOS, type EscenarioDeVentas } from '../ventas-y-cobros.soporte.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import { crearCuentaBancaria } from './escenarios-de-bancos.js';
import { registrarCliente } from './escenario-de-ventas.js';

const billetes = (...lineas: [string, number][]) =>
  lineas.map(([denominacion, cantidad]) => ({ denominacion, cantidad }));

export async function prepararChequesEnCaja(entorno: EntornoApi, nombre: string) {
  const e: EscenarioDeVentas = await prepararVentas(entorno, nombre, ['terceros', 'cuentas-por-cobrar', 'bancos']);
  await comoPropietario('update cuentas_por_cobrar.funciones_de_empresa set cartera = true where empresa_id = $1', [
    e.cuenta.empresaId,
  ]);
  const { clienteId } = await registrarCliente(e.cuenta, 'Ferretería El Clavo', { nit: '11111119' });
  const cuentaBancariaId = await crearCuentaBancaria(e.cuenta.propietario, 'Cuenta de cheques');
  let correlativo = 0;

  /** Un cargo sembrado: fiscal (saldo inicial) o de control (de una venta). */
  async function sembrarCargo(total: string, ventaId: string | null): Promise<string> {
    correlativo += 1;
    const [fila] = await comoPropietario<{ id: string }>(
      `insert into cuentas_por_cobrar.documentos
         (empresa_id, cuenta_id, origen, clase, tipo, cliente_id, venta_id, numero, fecha_emision, vencimiento, total, saldo_al_inicio)
       values ($1, $9, $2, 'cargo', $3, $4, $5, $6, current_date - 10, current_date + 20, $7, $8) returning id`,
      [
        e.cuenta.empresaId,
        ventaId ? 'venta_de_control' : 'saldo_inicial',
        ventaId ? 'comprobante_interno' : 'factura',
        clienteId,
        ventaId,
        `R-${correlativo}`,
        total,
        ventaId ? null : total,
        e.cuenta.cuentaId,
      ],
    );
    return fila!.id;
  }

  async function pagarConCheque(cargos: Array<[string, string]>, monto: string, turnoId = e.turnoId) {
    const respuesta = await e.cuenta.propietario.post(`/api/${P}/pagos`, {
      turnoId,
      clienteId,
      medioId: e.medios.cheque,
      monto,
      referencia: '8812',
      bancoDelCheque: 'Industrial',
      aplicaciones: cargos.map(([cargoId, abono]) => ({ cargoId, monto: abono })),
      claveDeIdempotencia: randomUUID(),
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    return (respuesta.cuerpo.recibos as Array<{ cobroId: string }>).map(({ cobroId }) => cobroId);
  }

  const rechazar = (cobroId: string, cuerpo: Record<string, unknown>) =>
    e.cuenta.propietario.post(`/api/${P}/cobros/${cobroId}/rechazar`, { motivo: 'Sin fondos', ...cuerpo });

  async function cerrarTurno(turnoId: string): Promise<void> {
    const arqueo = await e.cuenta.propietario.post(`${TURNOS}/${turnoId}/arqueos`, {
      clase: 'de_cierre',
      conteo: billetes(['100.00', 1]),
      motivoDeDiferencia: 'Cierre de prueba',
    });
    expect(arqueo.estado, JSON.stringify(arqueo.cuerpo)).toBe(201);
    const cierre = await e.cuenta.propietario.post(`${TURNOS}/${turnoId}/cerrar`);
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBeLessThan(300);
  }

  return { e, clienteId, cuentaBancariaId, sembrarCargo, pagarConCheque, rechazar, cerrarTurno };
}

export type ChequesEnCaja = Awaited<ReturnType<typeof prepararChequesEnCaja>>;

/** Lo que la auditoría guardó del cobro antes de rechazarlo. */
export async function auditoriaDelRechazo(cobroId: string): Promise<Record<string, unknown>> {
  const [fila] = await comoPropietario<{ anterior: Record<string, unknown> }>(
    `select anterior from core.auditoria where recurso = 'cuentas-por-cobrar.cobros' and registro_id = $1
     and accion = 'anular'`,
    [cobroId],
  );
  return fila!.anterior;
}
