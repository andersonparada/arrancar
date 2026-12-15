import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';

/** Condonar un saldo (terminar un anticipo o una deuda con el patrono que aún debe) pide su propio permiso (§31.3). */
export class CondonarSinPermiso extends AccesoDenegado {
  override readonly codigo = 'anticipos_sin_permiso';

  constructor() {
    super('Para terminar un anticipo o una deuda con saldo (condonarlo) necesita el permiso de condonar anticipos.');
  }
}
