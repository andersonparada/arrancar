import { RecursoDuplicado } from '../aplicacion/errores.js';
import { ReglaDeNegocioInfringida } from '../dominio/errores.js';

/** La base de datos rechazó un registro cuyo rango se traslapa con el de otro. */
export class RangoTraslapado extends ReglaDeNegocioInfringida {
  readonly codigo = 'traslape';
}

/** La base de datos rechazó un valor repetido en una columna única. */
export class ValorUnicoRepetido extends RecursoDuplicado {
  override readonly codigo = 'duplicado';
}
