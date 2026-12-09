import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Una devolución de venta pide más de lo que queda por devolver de la salida. */
export class DevolucionDeVentaMayorQueLaSalida extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_de_venta_mayor_que_la_salida';

  constructor(disponible: string) {
    super(`La devolución pasa de lo que queda por devolver de esa venta (${disponible}).`, { disponible });
  }
}

/** La devolución lleva una fecha anterior a la de la salida que devuelve. */
export class DevolucionDeVentaAntesDeLaSalida extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_de_venta_antes_de_la_salida';

  constructor() {
    super('La fecha de la devolución no puede ser anterior a la de la venta que devuelve.');
  }
}

/** La devolución mezcla salidas de bodegas distintas: entra a una sola bodega. */
export class DevolucionDeVentaDeVariasBodegas extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_de_venta_de_varias_bodegas';

  constructor() {
    super('Una devolución entra a una sola bodega: haga una por bodega.');
  }
}

/**
 * Un documento que ordenó otro módulo (una venta) no se anula desde Inventarios ni desde otro origen: solo por la orden
 * del módulo que lo creó (A-14, S-21).
 */
export class DocumentoDeOtroModulo extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_de_otro_modulo';

  constructor(modulo: string) {
    super(`El documento lo ordenó el módulo «${modulo}»: anúlelo desde allí.`, { modulo });
  }
}

/** La salida de una venta con devoluciones vigentes no se anula: primero se anulan ellas. */
export class SalidaConDevoluciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'salida_con_devoluciones';

  constructor(numeros: readonly string[]) {
    super(`La salida tiene devoluciones vigentes (${numeros.join(', ')}): anúlelas primero.`, {
      documentos: [...numeros],
    });
  }
}

/** Alguna entrada de producción de un ajuste de costo no existe, no se ve o no es del origen que lo pide (S-7). */
export class EntradasDeOrigenInvalidas extends ReglaDeNegocioInfringida {
  readonly codigo = 'entradas_de_origen_invalidas';

  constructor() {
    super(
      'Alguna entrada de producción no existe, no está vigente, no es de este origen o está en una bodega que usted no ve: no se ajustó nada.',
    );
  }
}
