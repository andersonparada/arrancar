import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { FaltaElMotivoDelPago } from '../../../dominio/errores-de-pagos.js';
import type { PagoGuardado, RepositorioDePagos } from '../../puertos/puertos-de-pagos.js';

/** El pago vigente con su documento bloqueado, para cambiarlo sin que otro lo haga a la vez. */
export async function pagoVigenteBloqueado(pagos: RepositorioDePagos, pagoId: string): Promise<PagoGuardado> {
  const encontrado = await pagos.buscar(pagoId);
  if (!encontrado) throw new RecursoNoEncontrado('El pago');
  await pagos.bloquearDocumento(encontrado.documentoId);
  const pago = await pagos.buscar(pagoId);
  if (!pago?.vigente) throw new RecursoNoEncontrado('El pago');
  return pago;
}

export function exigirMotivo(motivo: string | null | undefined): string {
  const limpio = motivo?.trim();
  if (!limpio) throw new FaltaElMotivoDelPago();
  return limpio;
}
