import { RecursoEnUso } from '../../core/compartido/aplicacion/errores.js';

/** La forma ya tiene ventas (o sus numeraciones ya tienen documentos): no se elimina, se inactiva. */
export class FormaConVentas extends RecursoEnUso {
  override readonly codigo: string = 'forma_con_ventas';

  constructor() {
    super('La forma ya tiene ventas y no se puede eliminar: inactívela.');
  }
}
