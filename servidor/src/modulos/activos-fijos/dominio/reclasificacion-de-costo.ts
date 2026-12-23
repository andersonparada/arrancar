import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Costo, type CostoId } from './costo.js';
import { CostoNoReclasificable } from './errores-de-costo.js';

/**
 * El costo igual al original pero en otro activo en construcción (U-7, «Reclasificar costo»): misma clase, fecha, monto,
 * origen y soporte. El original se anula aparte, con su motivo, y deja el rastro.
 * @throws CostoNoReclasificable si el destino es el mismo activo, el costo es de una mejora o trae un archivo adjunto.
 */
export function costoReclasificado(original: Costo, activoDestinoId: string): Costo {
  const propiedades = original.instantanea();
  if (propiedades.activoId === activoDestinoId)
    throw new CostoNoReclasificable('Elija un activo distinto de aquel donde está el costo.');
  if (propiedades.mejoraId)
    throw new CostoNoReclasificable('El costo de una mejora o costo posterior no se pasa a otro activo.');
  if (propiedades.archivoId)
    throw new CostoNoReclasificable(
      'El costo tiene un archivo adjunto: anúlelo y regístrelo de nuevo en el otro activo.',
    );
  return Costo.reconstruir({
    ...propiedades,
    id: Identificador.nuevo() as CostoId,
    activoId: activoDestinoId,
    // Contabilidad busca por la raíz la partida del costo, aunque haya pasado por varias obras (CT-ORI-g).
    costoRaizId: propiedades.costoRaizId ?? propiedades.id.valor,
  });
}
