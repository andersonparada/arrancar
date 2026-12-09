import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { depositoDto, reciboDeDepositoDto, type DepositoConRecibosDto } from '../../dto/deposito-de-efectivo.dto.js';
import type { ConsultasDeDepositosDeEfectivo } from '../../puertos/puertos-de-depositos.js';

/** El depósito con los recibos que ligó. @throws RecursoNoEncontrado si no existe o es de otra empresa. */
export async function detalleDelDeposito(
  consultas: ConsultasDeDepositosDeEfectivo,
  id: string,
): Promise<DepositoConRecibosDto> {
  const fila = await consultas.buscar(id);
  if (!fila) throw new RecursoNoEncontrado('El depósito');
  const recibos = await consultas.recibosDe(id);
  return { ...depositoDto(fila), recibos: recibos.map(reciboDeDepositoDto) };
}
