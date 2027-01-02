import { ref } from 'vue';
import type { PagosDeUnDocumento } from '../../servicios/pagos.api';

/** Los avisos que respondió registrar. */
export interface AvisosDelRegistro {
  avisos: string[];
  /** Los que quedan cuando la sección del pago ya dice el del conteo junto a su pago. */
  avisosSinElDelConteo: string[];
}

const SIN_AVISOS: AvisosDelRegistro = { avisos: [], avisosSinElDelConteo: [] };

const pendientes = ref<(AvisosDelRegistro & { documentoId: string }) | null>(null);

/** Deja los avisos del registro para que la ficha del documento recién creado los muestre completos. */
export function dejarAvisosDelRegistro(documentoId: string, { avisos, avisosSinElDelConteo }: AvisosDelRegistro): void {
  pendientes.value = avisos.length > 0 ? { documentoId, avisos, avisosSinElDelConteo } : null;
}

/** Los avisos que dejó el registro de ese documento; se entregan una sola vez. */
export function tomarAvisosDelRegistro(documentoId: string): AvisosDelRegistro {
  const tomados = pendientes.value?.documentoId === documentoId ? pendientes.value : SIN_AVISOS;
  pendientes.value = null;
  return tomados;
}

/** Lo que la ficha muestra del registro, sin repetir lo que la sección del pago ya dice. */
export function avisosQueFaltanPorDecir(registro: AvisosDelRegistro, pagos: PagosDeUnDocumento | null): string[] {
  const yaLoDice = pagos?.pagos.some((pago) => pago.antesDelPrimerConteo);
  return yaLoDice ? registro.avisosSinElDelConteo : registro.avisos;
}
