import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { FichaDelSaldoSinIdentificacion, SaldoEnFichaGenerica } from '../../../../dominio/camino-de-devolucion.js';
import { esFichaSinNombre } from '../../../../dominio/ficha-sin-nombre.js';
import {
  AVISO_DE_FICHA_SIN_IDENTIFICACION,
  tieneIdentificacion,
} from '../../../../dominio/identificacion-del-saldo.js';
import type { ClientesDeFacturas } from '../../../puertos/puertos-de-certificacion-de-venta.js';

export interface RevisionDeLaFichaDelSaldo {
  clientes: ClientesDeFacturas;
  ajustes: { identificacionDelSaldo(operador: Operador): Promise<'avisar' | 'exigir'> };
}

/**
 * La ficha a cuyo nombre va a quedar un saldo: nunca una genérica; sin NIT ni DPI avisa o impide según la empresa.
 * Devuelve el aviso, o `null`.
 *
 * @throws SaldoEnFichaGenerica o FichaDelSaldoSinIdentificacion.
 */
export async function revisarLaFichaDelSaldo(
  { clientes, ajustes }: RevisionDeLaFichaDelSaldo,
  operador: Operador,
  clienteId: string,
): Promise<string | null> {
  const ficha = await clientes.ficha(clienteId);
  if (!ficha || esFichaSinNombre(ficha.nombre)) throw new SaldoEnFichaGenerica();
  if (tieneIdentificacion(ficha)) return null;
  if ((await ajustes.identificacionDelSaldo(operador)) === 'exigir') throw new FichaDelSaldoSinIdentificacion();
  return AVISO_DE_FICHA_SIN_IDENTIFICACION;
}
