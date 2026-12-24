import type { Auditoria, EntradaDeAuditoria } from '../../core/compartido/aplicacion/auditoria.js';
import { enmascararCuenta } from './proyector-de-trabajadores.js';

type ConOrden = { orden?: { cuentaDeEntrega?: string | null } | null };

/** La cuenta de entrega de un embargo no queda completa en la auditoría (§43.9). */
function sinLaCuentaCompleta(anterior: unknown): unknown {
  const orden = (anterior as ConOrden | null | undefined)?.orden;
  if (!orden?.cuentaDeEntrega) return anterior;
  return { ...(anterior as object), orden: { ...orden, cuentaDeEntrega: enmascararCuenta(orden.cuentaDeEntrega) } };
}

/** La auditoría que usan los casos de uso de los descuentos y los embargos. */
export class AuditoriaDeDescuentos implements Auditoria {
  constructor(private readonly auditoria: Auditoria) {}

  registrar(entrada: EntradaDeAuditoria): Promise<void> {
    return this.auditoria.registrar({ ...entrada, anterior: sinLaCuentaCompleta(entrada.anterior) });
  }
}
