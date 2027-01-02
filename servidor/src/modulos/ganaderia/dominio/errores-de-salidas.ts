import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la compra de ganado no cumple sus reglas (cabezas, peso, precio, guía). */
export class CompraInvalida extends DatoInvalido {
  readonly codigo = 'compra_invalida';
}

/** Un dato de la venta de ganado no cumple sus reglas. */
export class VentaInvalida extends DatoInvalido {
  readonly codigo = 'venta_invalida';
}

/** Un dato de la baja no cumple sus reglas (tipo, causa, detalle o peso). */
export class BajaInvalida extends DatoInvalido {
  readonly codigo = 'baja_invalida';
}

/** La muerte se registra con su causa. */
export class MuerteSinCausa extends DatoInvalido {
  readonly codigo = 'muerte_sin_causa';
}

/** Un documento de respaldo no cumple sus reglas (clase, número, fecha o emisor). */
export class DocumentoDeRespaldoInvalido extends DatoInvalido {
  readonly codigo = 'documento_de_respaldo_invalido';
}

/** El animal está en retiro de carne: su venta, consumo o donación se rechaza salvo que se fuerce con motivo. */
export class AnimalEnRetiro extends ReglaDeNegocioInfringida {
  readonly codigo = 'animal_en_retiro';
}

/** La devolución al propietario solo es para el ganado que no es de la empresa. */
export class DevolucionSoloDeGanadoAjeno extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_solo_de_ganado_ajeno';
}

/** El documento del libro está ligado a una compra de ganado vigente. */
export class CompraLigadaEnGanaderia extends ReglaDeNegocioInfringida {
  readonly codigo = 'compra_ligada_en_ganaderia';
}

/** El documento de venta ya está ligado a otra venta de ganado. */
export class DocumentoDeVentaYaLigado extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_de_venta_ya_ligado';
}

/**
 * Qué hacer cuando el documento ya respalda otra venta de ganado; `otra` es su número, o `null` si el operador no la
 * ve. Ventas y cobros solo se nombra si la cuenta lo tiene activo.
 */
export function documentoYaLigado(otra: string | null, { conVentasYCobros }: { conVentasYCobros: boolean }) {
  const juntar =
    'Si cubre las dos y los animales son de la misma finca, desligue y anule las dos ventas de ganado y regístrelas como una sola.';
  const porSuVenta = conVentasYCobros ? ' Si cada una tiene su venta en Ventas y cobros, ligue esa.' : '';
  const cual = otra ? `la venta de ganado ${otra}` : 'otra venta de ganado';
  return new DocumentoDeVentaYaLigado(`El documento ya respalda ${cual}. ${juntar}${porSuVenta}`);
}

/** La venta tiene un documento ligado: se desliga antes de anularla. */
export class VentaConDocumentoLigado extends ReglaDeNegocioInfringida {
  readonly codigo = 'venta_con_documento_ligado';
}

/** La venta no tiene documento que desligar. */
export class VentaSinDocumentoLigado extends ReglaDeNegocioInfringida {
  readonly codigo = 'venta_sin_documento_ligado';
}

/** Un animal de la compra ya tiene historia (eventos, traslados, baja): no se puede anular la compra. */
export class AltaConEventos extends ReglaDeNegocioInfringida {
  readonly codigo = 'alta_con_eventos';
}

/** La baja de una venta se anula anulando la venta. */
export class BajaDeUnaVenta extends ReglaDeNegocioInfringida {
  readonly codigo = 'baja_de_una_venta';
}

/** La baja no puede ser anterior a lo último que le pasó al animal (alta, categoría, traslado o propiedad). */
export class BajaAnteriorAUnMovimiento extends ReglaDeNegocioInfringida {
  readonly codigo = 'baja_anterior_a_un_movimiento';
}

/** La línea pertenece a un documento del Libro de compras que ya está anulado. */
export class DocumentoDeCompraAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_de_compra_anulado';
}

/** La línea del libro ya alimenta otra compra de ganado. */
export class LineaDelLibroYaLigada extends ReglaDeNegocioInfringida {
  readonly codigo = 'linea_del_libro_ya_ligada';
}
