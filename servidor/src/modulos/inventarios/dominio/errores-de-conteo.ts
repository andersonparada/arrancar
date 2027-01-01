import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de un conteo no cumple sus reglas. */
export class ConteoInvalido extends DatoInvalido {
  readonly codigo = 'conteo_invalido';
}

/** Solo un conteo en curso admite contar, cerrar o anular. */
export class ConteoNoEnCurso extends ReglaDeNegocioInfringida {
  readonly codigo = 'conteo_no_en_curso';

  constructor() {
    super('El conteo ya no está en curso.');
  }
}

/** La bodega se está contando y la empresa pidió que no admita movimientos mientras tanto (INV-A8). */
export class BodegaEnConteo extends ReglaDeNegocioInfringida {
  readonly codigo = 'bodega_en_conteo';

  constructor() {
    super('La bodega está en inventario físico: no admite movimientos hasta que se cierre o se anule el conteo.');
  }
}

/** Una bodega lleva un solo conteo a la vez. */
export class ConteoEnCursoEnLaBodega extends ReglaDeNegocioInfringida {
  readonly codigo = 'conteo_en_curso_en_la_bodega';

  constructor() {
    super('La bodega ya tiene un conteo en curso: ciérrelo o anúlelo antes de abrir otro.');
  }
}

/** La bodega tiene un conteo en curso: no se inactiva hasta cerrarlo o anularlo. */
export class BodegaConConteoEnCurso extends ReglaDeNegocioInfringida {
  readonly codigo = 'bodega_con_conteo_en_curso';

  constructor() {
    super('La bodega tiene un conteo en curso. Ciérrelo o anúlelo antes de inactivarla.');
  }
}

/** El artículo está en un conteo en curso: no se inactiva hasta cerrarlo o anularlo. */
export class ArticuloEnConteoEnCurso extends ReglaDeNegocioInfringida {
  readonly codigo = 'articulo_en_conteo_en_curso';

  constructor() {
    super('El artículo está en un conteo en curso. Cierre o anule el conteo antes de inactivarlo.');
  }
}

/** Al cerrar quedan artículos sin contar y no se confirmó que cuentan como cero. `detalles` lleva cuántos son. */
export class ConteoConPendientes extends ReglaDeNegocioInfringida {
  readonly codigo = 'conteo_con_pendientes';

  constructor(pendientes: number) {
    super(`Faltan ${pendientes} artículos por contar: cuéntelos o confirme que los no contados son cero para cerrar.`, {
      pendientes,
    });
  }
}

/** Un conteo con fecha pasada no puede abrirse si la bodega ya tuvo movimientos después de esa fecha. */
export class ConteoConMovimientosPosteriores extends ReglaDeNegocioInfringida {
  readonly codigo = 'conteo_con_movimientos_posteriores';

  constructor(fecha: string) {
    super(
      `La bodega tuvo movimientos después del ${fecha}: no se puede contar con esa fecha. Abra el conteo con la fecha de hoy.`,
    );
  }
}

/** Lo ya contado (o en conteo) no se corrige: la misma diferencia se ajustaría dos veces (D2 §7). */
export class ArticuloYaContado extends ReglaDeNegocioInfringida {
  readonly codigo = 'articulo_ya_contado';

  constructor({ numero, estado, articulo }: { numero: number; estado: string; articulo: string }) {
    super(
      estado === 'en_curso'
        ? `«${articulo}» está en el conteo n.º ${numero}, que sigue en curso. Termínelo y resuelva su ajuste.`
        : `«${articulo}» ya se contó en el conteo n.º ${numero}. Apruebe o resuelva su ajuste: la diferencia se ` +
            'corrige ahí.',
    );
  }
}

/** El mismo impedimento cuando el conteo es de una bodega que quien anula no ve: no se le revela cuál es. */
export class ContadoEnOtraBodega extends ReglaDeNegocioInfringida {
  readonly codigo = 'articulo_ya_contado';

  constructor() {
    super(
      'Lo que dio este lote ya se contó y no se puede anular así. Pídale a quien vea todas las bodegas que lo revise.',
    );
  }
}
