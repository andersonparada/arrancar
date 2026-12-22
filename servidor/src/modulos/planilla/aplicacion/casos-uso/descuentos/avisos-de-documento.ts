import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';

/** Las personas que se ven y, sin nombrarlas, cuántas más quedan fuera del alcance. */
function textoDe({ total, visibles }: { total: number; visibles: string[] }): string {
  const fuera = total - visibles.length;
  const partes = [...visibles, ...(fuera > 0 ? [`${fuera} fuera de su alcance`] : [])];
  return `Ese número de documento ya está en otro descuento de: ${partes.join(' y ')}.`;
}

/**
 * Avisa `documento_repetido` sin bloquear: la misma clase, subtipo y número (sin espacios ni mayúsculas) en otro descuento
 * no anulado de la empresa. No aplica a embargos (§37.20, punto 10).
 */
export async function avisoDeDocumentoRepetido(
  consultas: Pick<ConsultasDeDescuentos, 'documentosRepetidos'>,
  descuento: DescuentoDto,
): Promise<AvisoDePago[]> {
  const { clase, subtipoDeDeuda, constanciaNumero, id } = descuento;
  if (constanciaNumero === null || esEmbargo(clase)) return [];
  const repetidos = await consultas.documentosRepetidos({
    clase,
    subtipo: subtipoDeDeuda,
    numero: constanciaNumero,
    excluido: id,
  });
  return repetidos.total === 0 ? [] : [{ codigo: 'documento_repetido', detalle: textoDe(repetidos) }];
}
