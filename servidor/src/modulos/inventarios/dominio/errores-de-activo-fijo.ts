import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El activo elegido en una salida a obra o a mantenimiento no existe, o no está en el estado que el destino pide. */
export class ActivoDeSalidaInvalido extends ReglaDeNegocioInfringida {
  readonly codigo = 'activo_de_salida_invalido';
}

/** Un recálculo cambiaría el costo de una salida a obra, y el activo ya recibió el costo anterior. */
export class RecalculoCambiaSalidaDeObra extends ReglaDeNegocioInfringida {
  readonly codigo = 'recalculo_cambia_salida_de_obra';

  /** Solo lleva los documentos que el usuario ve; `hayOtras` avisa de salidas de otra bodega. */
  constructor(
    readonly documentoIds: readonly string[],
    hayOtras = false,
  ) {
    super(
      'Esto cambiaría el costo de una salida a obra o uso propio, y el activo ya recibió el costo anterior. ' +
        'Anule esa salida, registre esto y vuelva a registrar la salida.' +
        (hayOtras ? ' Hay una salida de otra bodega: pida ayuda a quien la ve.' : ''),
      { documentoIds: [...documentoIds] },
    );
  }
}

export const SIN_ACTIVO = (): ActivoDeSalidaInvalido => new ActivoDeSalidaInvalido('El activo elegido no existe.');

export const ACTIVO_NO_EN_CONSTRUCCION = (codigo: string): ActivoDeSalidaInvalido =>
  new ActivoDeSalidaInvalido(
    `El activo ${codigo} no está en construcción: a obra o uso propio solo se saca hacia un activo en construcción.`,
  );

export const ACTIVO_DADO_DE_BAJA = (codigo: string): ActivoDeSalidaInvalido =>
  new ActivoDeSalidaInvalido(`El activo ${codigo} está dado de baja: no recibe mantenimiento.`);

/** Una devolución de obra pide más de lo que queda por devolver de la salida. */
export class DevolucionDeObraMayorQueLaSalida extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_de_obra_mayor_que_la_salida';

  constructor(disponible: string) {
    super(`La devolución pasa de lo que queda por devolver de esa salida a obra (${disponible}).`, { disponible });
  }
}

/** La devolución lleva una fecha anterior a la de la salida a obra que devuelve. */
export class DevolucionDeObraAntesDeLaSalida extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_de_obra_antes_de_la_salida';

  constructor() {
    super('La devolución no puede ser anterior a la salida a obra que devuelve.');
  }
}

/** Una devolución de obra devuelve los renglones de una sola salida (un documento, una bodega, un activo). */
export class DevolucionDeObraDeVariasSalidas extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_de_obra_de_varias_salidas';

  constructor() {
    super('Una devolución de obra es de una sola salida: registre una devolución por cada salida.');
  }
}

/** La salida a obra tiene devoluciones vigentes: se anulan primero (de lo contrario el activo quedaría con costo de más). */
export class SalidaDeObraConDevoluciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'salida_de_obra_con_devoluciones';

  constructor(devoluciones: readonly string[]) {
    super(`La salida tiene devoluciones de obra vigentes (${devoluciones.join(', ')}): anúlelas primero.`, {
      devoluciones: [...devoluciones],
    });
  }
}
