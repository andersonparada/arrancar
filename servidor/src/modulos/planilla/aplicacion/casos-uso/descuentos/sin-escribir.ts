import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import { AVISO_POR_AUTORIZAR } from '../embargos/solicitudes-de-embargo.js';

/**
 * ¿La corrección quedó entera por autorizar? Entonces nada cambió en la orden y no deja un `corregir` en la auditoría:
 * el rastro es el de las solicitudes.
 */
export async function quedoTodoPorAutorizar(
  consultas: ConsultasDeDescuentos,
  antes: DescuentoDto,
  advertencias: readonly AvisoDePago[],
): Promise<boolean> {
  if (!advertencias.some((aviso) => aviso.codigo === AVISO_POR_AUTORIZAR.codigo)) return false;
  return JSON.stringify(await consultas.obtener(antes.id)) === JSON.stringify(antes);
}
