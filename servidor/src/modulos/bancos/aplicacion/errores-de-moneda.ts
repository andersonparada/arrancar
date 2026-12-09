import { RecursoEnUso } from '../../core/compartido/aplicacion/errores.js';

/** La cuenta ya tiene movimientos (aunque estén anulados): su moneda no se cambia, la base tampoco lo permite (§7.2 punto 1). */
export class MonedaDeCuentaConMovimientos extends RecursoEnUso {
  override readonly codigo = 'moneda_de_cuenta_con_movimientos';

  constructor() {
    super('La cuenta ya tiene movimientos, aunque estén anulados, y no se puede cambiar su moneda.');
  }
}
