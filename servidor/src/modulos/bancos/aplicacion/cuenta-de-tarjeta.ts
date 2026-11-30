import { TIPO_TARJETA } from '../dominio/datos-de-tarjeta.js';
import type { ConsultasMovimientos } from './puertos/consultas-movimientos.js';

/** Si la cuenta es una tarjeta de crédito. @throws RecursoNoEncontrado si no existe o es de otra empresa. */
export async function cuentaEsTarjeta(
  consultas: Pick<ConsultasMovimientos, 'perfilDe'>,
  cuentaBancariaId: string,
): Promise<boolean> {
  return (await consultas.perfilDe(cuentaBancariaId)).tipo === TIPO_TARJETA;
}
