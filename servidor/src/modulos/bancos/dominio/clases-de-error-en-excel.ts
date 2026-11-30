import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Las clases de error que el Excel de partidas escribe con el sentido de la cuenta que las lee. */
export type ClaseDeErrorEnExcel =
  'error_del_banco_suma' | 'error_del_banco_resta' | 'error_del_emisor_aumenta' | 'error_del_emisor_reduce';

export class ClaseDeErrorNoCorrespondeALaCuenta extends ReglaDeNegocioInfringida {
  readonly codigo = 'clase_de_error_no_corresponde_a_la_cuenta';

  constructor(mensaje: string) {
    super(mensaje);
  }
}

/**
 * Exige que la clase de error corresponda al tipo de cuenta: en una cuenta de banco, «suma / resta» al saldo en libros; en
 * una tarjeta, «aumenta / reduce» el saldo por pagar (un error que suma al banco no dice si se debe más o menos).
 * @throws ClaseDeErrorNoCorrespondeALaCuenta
 */
export function exigirClaseDeErrorDelTipoDeCuenta(clase: string, esTarjeta: boolean): void {
  const delEmisor = clase.startsWith('error_del_emisor');
  if (esTarjeta && clase.startsWith('error_del_banco')) {
    throw new ClaseDeErrorNoCorrespondeALaCuenta(
      'En una tarjeta use «Error del emisor que aumenta el saldo por pagar» o «Error del emisor que reduce el saldo por pagar».',
    );
  }
  if (!esTarjeta && delEmisor) {
    throw new ClaseDeErrorNoCorrespondeALaCuenta(
      'Las clases «Error del emisor» son solo de tarjetas de crédito; en una cuenta de banco use «Error del banco que suma / resta».',
    );
  }
}
