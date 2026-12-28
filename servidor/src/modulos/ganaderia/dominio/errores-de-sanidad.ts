import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la aplicación sanitaria no cumple sus reglas (dosis, unidad, vía o textos). */
export class AplicacionInvalida extends DatoInvalido {
  readonly codigo = 'aplicacion_invalida';
}

/** Fuera de bovinos y búfalos los días del catálogo no sirven: hay que escribir los de la etiqueta. */
export class RetiroSinConfirmar extends DatoInvalido {
  readonly codigo = 'retiro_sin_confirmar';
}

/** Un producto inactivo no se aplica: reactívelo o elija otro. */
export class ProductoSanitarioInactivo extends ReglaDeNegocioInfringida {
  readonly codigo = 'producto_sanitario_inactivo';
}

/** La aplicación descargó inventario: no se elimina, se anula (así se anula también su salida de bodega). */
export class AplicacionConDescarga extends ReglaDeNegocioInfringida {
  readonly codigo = 'aplicacion_con_descarga';
}

/** La aplicación dejó retiro de huevos: no se elimina, se anula, para que quede su rastro. */
export class AplicacionConRetiroDeHuevos extends ReglaDeNegocioInfringida {
  readonly codigo = 'aplicacion_con_retiro_de_huevos';
}

/** La aplicación no descargó inventario: no hay nada que anular, se elimina (queda en la auditoría). */
export class AplicacionSinDescarga extends ReglaDeNegocioInfringida {
  readonly codigo = 'aplicacion_sin_descarga';
}

/** Para descargar inventario, el producto sanitario debe estar ligado a un artículo de Inventarios. */
export class ProductoSinArticulo extends ReglaDeNegocioInfringida {
  readonly codigo = 'producto_sanitario_sin_articulo';
}
