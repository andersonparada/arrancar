import { MESES } from '../../core/impresion/pdf/monto-del-pdf.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de un documento de inventario no cumple sus reglas. */
export class DocumentoInvalido extends DatoInvalido {
  readonly codigo = 'documento_invalido';
}

/** El artículo maneja lotes y el renglón no dice cuál. */
export class LoteObligatorio extends ReglaDeNegocioInfringida {
  readonly codigo = 'lote_obligatorio';

  constructor(articulo: string) {
    super(`El artículo ${articulo} maneja lotes: elija el lote.`);
  }
}

/** El mes del documento ya se cerró: se corrige con un documento nuevo en un mes abierto. */
export class MesCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_cerrado';

  constructor(periodo: string) {
    super(`El mes ${periodo.slice(0, 7)} está cerrado en el inventario.`, { periodo });
  }
}

/** Contabilidad ya cerró el mes del documento: quitar sus movimientos dejaría el kardex distinto del mayor. */
export class MesCerradoEnContabilidad extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_cerrado';

  constructor(periodo: string, { definitivo }: { definitivo: boolean }) {
    const salida = definitivo ? 'Corrija' : 'Pida reabrirlo o corrija';
    super(
      `${nombreDelMes(periodo)} ya está cerrado en Contabilidad. ${salida} la existencia con un ajuste de este mes.`,
      {
        periodo,
      },
    );
  }
}

/** Dónde está cerrado el mes de algo que ordenó otro módulo. */
export interface CierreDelMes {
  inventario: boolean;
  contabilidad: boolean;
  definitivo: boolean;
}

/**
 * El mes está cerrado y el documento lo ordenó otro módulo: un ajuste devuelve la existencia pero no le quita el costo a
 * quien lo ordenó, así que no se sugiere; solo queda reabrir el mes.
 */
export class MesCerradoDeLoOrdenado extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_cerrado';

  constructor(periodo: string, cierre: CierreDelMes) {
    super(mensajeDeLoOrdenado(nombreDelMes(periodo), cierre), { periodo });
  }
}

export function nombreDelMes(periodo: string): string {
  const mes = MESES[Number(periodo.slice(5, 7)) - 1]!;
  return `${mes[0]!.toUpperCase()}${mes.slice(1)}`;
}

function mensajeDeLoOrdenado(mes: string, { inventario, contabilidad, definitivo }: CierreDelMes): string {
  if (definitivo)
    return `${mes} está cerrado en definitivo y no se puede reabrir. Consulte a su contador antes de corregir la existencia.`;
  const salida = !contabilidad
    ? 'en el inventario. Pida que lo reabran'
    : inventario
      ? 'en el inventario y en Contabilidad. Pida que lo reabran en los dos'
      : 'en Contabilidad. Pida al contador que lo reabra';
  return `${mes} ya está cerrado ${salida} para poder anular. Un ajuste de existencia no corrige el costo de la producción.`;
}

/** La fecha es anterior al inicio de la empresa: lo anterior entra como saldo inicial. */
export class FechaAnteriorAlInicio extends ReglaDeNegocioInfringida {
  readonly codigo = 'fecha_anterior_al_inicio';

  constructor(fechaDeInicio: string) {
    super(`La fecha es anterior al inicio de la empresa (${fechaDeInicio}): registre un saldo inicial.`, {
      fechaDeInicio,
    });
  }
}

/** El documento ya estaba anulado. */
export class DocumentoYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_ya_anulado';

  constructor() {
    super('El documento ya está anulado.');
  }
}

/** El destino de la salida todavía no está disponible (necesita Activos fijos). */
export class DestinoNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'destino_no_disponible';

  constructor() {
    super('Ese destino solo se ofrece con Activos fijos activo: saque a gasto o pida a soporte que active el módulo.');
  }
}

/** La bodega o el artículo está inactivo y no admite movimientos. */
export class ElementoInactivo extends ReglaDeNegocioInfringida {
  readonly codigo = 'elemento_inactivo';

  constructor(elemento: string) {
    super(`${elemento} está inactivo y no admite movimientos.`);
  }
}

/** El método de costeo ya lo usó un movimiento: no se vuelve a elegir (para cambiarlo se pide autorización de la SAT). */
export class MetodoFijado extends ReglaDeNegocioInfringida {
  readonly codigo = 'metodo_fijado';

  constructor() {
    super('El método de costeo ya se usó en un movimiento: solo se cambia con la autorización de la SAT.');
  }
}

/** El destino de un traslado es la misma bodega de origen. */
export class TrasladoALaMismaBodega extends ReglaDeNegocioInfringida {
  readonly codigo = 'traslado_a_la_misma_bodega';

  constructor() {
    super('El destino del traslado debe ser otra bodega: elija una distinta del origen.');
  }
}

/** El traslado ya se recibió en el destino: la operación pedida solo vale mientras está en tránsito. */
export class TrasladoYaRecibido extends ReglaDeNegocioInfringida {
  readonly codigo = 'traslado_ya_recibido';

  constructor(mensaje = 'El traslado ya se recibió en la bodega de destino.') {
    super(mensaje);
  }
}

/** Una bodega que la operación necesita ver no está entre las que el usuario tiene asignadas. */
export class BodegaFueraDeAlcance extends ReglaDeNegocioInfringida {
  readonly codigo = 'bodega_fuera_de_alcance';

  constructor(mensaje: string) {
    super(mensaje);
  }
}
