import '../../../../core/contratos/cuentas-por-cobrar.contratos.js';
import type { RetencionDeCobroRegistrada } from '../../../../core/contratos/cuentas-por-cobrar.contratos.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import type { LineaPlanificada } from '../plan-de-hecho.js';
import { lineaDeBanco, parContable } from './ayudas-de-reglas.js';
import { RECURSO_DE_MOVIMIENTOS_DE_BANCOS } from './bancos-movimientos.js';
import { rolDelDinero, rolDelDineroAlCertificar } from './ventas-dinero.js';

export type Cobrado = EventosDominio['cuentas-por-cobrar.cobro_registrado'];

export const ROL_DE_LA_RETENCION = {
  iva: 'iva_retenido_por_acreditar',
  isr: 'isr_retenido_por_acreditar',
} as const satisfies Record<NonNullable<RetencionDeCobroRegistrada['impuesto']>, RolDeCuenta>;

/** La cuenta del dinero; con `fechaContable` (el recibo de una certificación) también la de la tarjeta. */
export const rolDeEsteCobro = ({ fechaContable, destinoDelDinero }: Cobrado) =>
  fechaContable ? rolDelDineroAlCertificar(destinoDelDinero) : rolDelDinero(destinoDelDinero);

/** La línea de Clientes o de Anticipos, con el cliente como tercero. */
export const delCliente = (rol: 'clientes' | 'anticipos_de_clientes', clienteId: string) => ({ rol, clienteId });

/** Lo que pasa de Anticipos a Clientes; `invertido`, de vuelta. */
export const aplicacionDelAnticipo = (clienteId: string, monto: number, invertido = false): LineaPlanificada[] =>
  parContable(delCliente('anticipos_de_clientes', clienteId), delCliente('clientes', clienteId), { monto, invertido });

/** La nota que Bancos ya tenía: el banco ya está cargado; se descarga la cuenta que abonó esa nota. */
export function lineaDeLaNota(movimientoId: string | null | undefined, monto: number): LineaPlanificada {
  if (!movimientoId) throw new HechoIncompleto('el evento', 'movimiento de Bancos');
  const cuentaAbonadaPor = { modulo: RECURSO_DE_MOVIMIENTOS_DE_BANCOS, documentoId: movimientoId };
  return { rol: 'banco_sin_modulo', cuentaAbonadaPor, debe: monto, haber: 0 };
}

/** A dónde entró el dinero; `null` si el cobro no trajo dinero. */
export function lineaDelDinero(cobro: Cobrado): LineaPlanificada | null {
  const { forma, destinoDelDinero, cuentaBancariaId, montoCentavos } = cobro;
  if (montoCentavos <= 0) return null;
  if (forma === 'nota_ligada') return lineaDeLaNota(cobro.movimientoId, montoCentavos);
  if (destinoDelDinero === 'banco' && cuentaBancariaId) {
    return lineaDeBanco(cuentaBancariaId, { debe: montoCentavos });
  }
  return { rol: rolDeEsteCobro(cobro)!, debe: montoCentavos, haber: 0 };
}
