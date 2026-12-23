import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El menú no cumple sus reglas. */
export class MenuInvalido extends DatoInvalido {
  readonly codigo = 'menu_invalido';
}

/** Un menú con ventas no se borra ni cambia de fecha: se inactiva. */
export class MenuConVentas extends ReglaDeNegocioInfringida {
  readonly codigo = 'menu_con_ventas';

  constructor() {
    super('El menú ya tiene ventas: no se puede borrar ni cambiar de fecha. Puede inactivarlo.');
  }
}

/** La venta nombra un menú que no está activo ese día o que no ofrece ese producto. */
export class ProductoFueraDelMenu extends DatoInvalido {
  readonly codigo = 'producto_fuera_del_menu';

  constructor(producto: string) {
    super(`«${producto}» no está en el menú de ese día: actualice el mostrador.`);
  }
}
