import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la venta no cumple sus reglas (cantidad, pago, motivo, fecha). */
export class VentaInvalida extends DatoInvalido {
  readonly codigo = 'venta_invalida';
}

/** Una línea no tiene precio mayor que cero: una cortesía no es una venta con descuento del 100 % (§4.3). */
export class LineaSinPrecio extends DatoInvalido {
  readonly codigo = 'linea_sin_precio';
}

/** El descuento pasa del máximo que se permite, aun con permiso, o deja la línea sin total. */
export class DescuentoSobreElMaximo extends ReglaDeNegocioInfringida {
  readonly codigo = 'descuento_sobre_el_maximo';
}

/** El descuento pasa del tope sin permiso y quien vende no tiene el permiso ni trajo la autorización de un encargado. */
export class DescuentoSinPermiso extends ReglaDeNegocioInfringida {
  readonly codigo = 'descuento_sin_permiso';
}

/** Lo pagado no es exactamente el total de la venta (contado). */
export class PagoNoCuadra extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_no_cuadra';
}

/** El producto no se puede vender: está inactivo o descarga existencias (eso llega con la venta con descarga). */
export class ProductoNoVendible extends ReglaDeNegocioInfringida {
  readonly codigo: string = 'producto_no_vendible';
}

/** Un bien sin existencia no se vende mientras la empresa controla existencias: hay que vincularlo a un artículo (§24.2). */
export class ProductoPorVincular extends ProductoNoVendible {
  override readonly codigo: string = 'producto_por_vincular';
}

/** Un producto con descarga (artículo, platillo o combo con ellos) se vende con el paso de venta con descarga (VCJ-4i). */
export class ProductoConDescarga extends ProductoNoVendible {
  override readonly codigo: string = 'producto_con_descarga';
}

/** La forma no se ofrece a esta caja o a este usuario (§3.3). */
export class FormaNoPermitida extends ReglaDeNegocioInfringida {
  readonly codigo = 'forma_no_permitida';
}

/** La forma está inactiva. */
export class FormaInactiva extends ReglaDeNegocioInfringida {
  readonly codigo = 'forma_inactiva';
}

/** La caja con turno no tiene turno abierto. */
export class TurnoNoAbierto extends ReglaDeNegocioInfringida {
  readonly codigo = 'turno_no_abierto';
}

/** En una empresa inscrita, cada venta de control declara su motivo (§3.8, VJ-P1). */
export class MotivoDeControlObligatorio extends DatoInvalido {
  readonly codigo = 'motivo_de_control_obligatorio';
}

/** Registrar con una fecha distinta de hoy exige permiso y motivo; nunca una fecha futura (§4.7). */
export class FechaDeVentaInvalida extends DatoInvalido {
  readonly codigo = 'fecha_de_venta_invalida';
}

/** La función de la empresa que esta venta necesita está apagada (caja con turno, o venta directa con la caja encendida). */
export class FuncionApagada extends ReglaDeNegocioInfringida {
  readonly codigo: string = 'funcion_apagada';
}

/** Con Bancos activo, la caja directa solo admite efectivo (§24.8-E): lo demás debe entrar por un depósito o por Bancos. */
export class CobroDirectoNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_directo_no_disponible';
}

/** Con la caja encendida, la caja directa solo recibe ventas a crédito sin pago (§24.3). */
export class CajaDirectaConCajaEncendida extends FuncionApagada {
  override readonly codigo: string = 'caja_directa_con_caja_encendida';
}

/** La empresa no tiene su fila de funciones: se falla cerrado (§24.10-S1). */
export class FuncionesSinConfigurar extends ReglaDeNegocioInfringida {
  readonly codigo = 'funciones_sin_configurar';
}

/** No hay numeración de control activa para la forma en esa caja (§25.4). */
export class NumeracionNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'numeracion_no_disponible';
}

/** La venta ya está anulada. */
export class VentaYaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'venta_ya_anulada';
}

/** Una venta formal no se anula aquí: va por su documento (anulación firmada o nota de crédito, §11.2). */
export class AnulacionSoloDesdeElOrigen extends ReglaDeNegocioInfringida {
  readonly codigo = 'anulacion_solo_desde_el_origen';
}

/** Una venta regularizada se anula después de anular su regularización. */
export class VentaRegularizada extends ReglaDeNegocioInfringida {
  readonly codigo = 'venta_regularizada';
}

/** Una venta con cargo en la cartera no se anula aquí mientras la cartera no lo permita (llega con CXC-3). */
export class VentaConCargo extends ReglaDeNegocioInfringida {
  readonly codigo = 'venta_con_cargo';
}

/** Anular una venta de un turno cerrado o de un día anterior devuelve dinero con un movimiento (llega con VCJ-5). */
export class AnulacionDeTurnoCerradoNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'anulacion_de_turno_cerrado_no_disponible';

  constructor() {
    super('Anular una venta de un turno cerrado o de un día anterior todavía no está disponible.');
  }
}

/** Más de una venta vigente tiene ese número en esa fecha (dos cajas o numeraciones): no se puede elegir una sola. */
export class VentaAmbigua extends ReglaDeNegocioInfringida {
  readonly codigo = 'venta_ambigua';
}
