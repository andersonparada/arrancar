import { ref } from 'vue';
import type { PagosDeUnDocumento } from '../../servicios/pagos.api';
import { TEXTOS_DEL_PAGO } from '../../textos-de-compras-pagadas';

interface AvisosPendientes {
  documentoId: string;
  avisos: string[];
}

const pendientes = ref<AvisosPendientes | null>(null);

/** Deja los avisos del registro para que la ficha del documento recién creado los muestre completos. */
export function dejarAvisosDelRegistro(documentoId: string, avisos: string[]): void {
  pendientes.value = avisos.length > 0 ? { documentoId, avisos } : null;
}

/** Los avisos que dejó el registro de ese documento; se entregan una sola vez. */
export function tomarAvisosDelRegistro(documentoId: string): string[] {
  const avisos = pendientes.value?.documentoId === documentoId ? pendientes.value.avisos : [];
  pendientes.value = null;
  return avisos;
}

/** Quita del registro lo que la sección del pago ya dice junto a su pago, para no leerlo dos veces. */
export function sinLoQueDiceElPago(avisos: string[], pagos: PagosDeUnDocumento | null): string[] {
  if (!pagos?.pagos.some((pago) => pago.antesDelPrimerConteo)) return avisos;
  return avisos.filter((aviso) => aviso !== TEXTOS_DEL_PAGO.antesDelPrimerConteo);
}
