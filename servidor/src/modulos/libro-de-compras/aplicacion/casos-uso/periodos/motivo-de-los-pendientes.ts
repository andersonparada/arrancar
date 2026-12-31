import { DeclaracionConFacturasPendientes } from '../../../dominio/periodos/errores-de-periodos.js';
import type { AvisoDeRevisionDto } from '../../dto/periodo.dto.js';

const DE_FACTURA_ELECTRONICA: readonly string[] = [
  'ventas_sin_factura',
  'facturas_rechazadas',
  'anulaciones_en_tramite',
  'facturas_sin_confirmar',
  'notas_en_tramite',
  'notas_rechazadas_sin_decidir',
];

/**
 * Con facturas electrónicas pendientes del mes se declara igual, pero diciendo por qué (contador, C7).
 * @returns el motivo que se guarda; `null` si no había nada pendiente.
 * @throws DeclaracionConFacturasPendientes si hay pendientes y no se escribió el motivo.
 */
export function motivoDeLosPendientes(
  revision: readonly AvisoDeRevisionDto[],
  motivo: string | undefined,
): string | null {
  const pendientes = revision.filter(({ codigo }) => DE_FACTURA_ELECTRONICA.includes(codigo));
  if (pendientes.length === 0) return null;
  if (!motivo?.trim()) throw new DeclaracionConFacturasPendientes(pendientes.map(({ mensaje }) => mensaje));
  return motivo.trim();
}
