import type { Auditoria, EntradaDeAuditoria } from '../../core/compartido/aplicacion/auditoria.js';
import { enmascararCuenta } from './proyector-de-trabajadores.js';

/** La cuenta de entrega, como la llama el DTO y como la llama una solicitud (columnas de la base). */
const CUENTAS_DE_ENTREGA = new Set(['cuentaDeEntrega', 'cuenta_de_entrega']);

const esObjetoSimple = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null && Object.getPrototypeOf(valor) === Object.prototype;

/**
 * La cuenta de entrega de un embargo no queda completa en la auditoría (§43.9), esté donde esté: en la orden, en lo pedido
 * (`cambio.anterior` y `cambio.nuevo`) o suelta.
 */
function sinLaCuentaCompleta(valor: unknown, clave = ''): unknown {
  if (CUENTAS_DE_ENTREGA.has(clave) && typeof valor === 'string') return enmascararCuenta(valor);
  if (Array.isArray(valor)) return valor.map((elemento) => sinLaCuentaCompleta(elemento));
  if (!esObjetoSimple(valor)) return valor;
  return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, sinLaCuentaCompleta(v, k)]));
}

/** La auditoría que usan los casos de uso de los descuentos y los embargos. */
export class AuditoriaDeDescuentos implements Auditoria {
  constructor(private readonly auditoria: Auditoria) {}

  registrar(entrada: EntradaDeAuditoria): Promise<void> {
    return this.auditoria.registrar({ ...entrada, anterior: sinLaCuentaCompleta(entrada.anterior) });
  }
}
