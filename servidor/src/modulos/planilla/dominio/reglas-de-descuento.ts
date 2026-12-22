import {
  AnticipoInvalido,
  DescuentoInvalido,
  DescuentoSinAutorizacion,
  MontoTotalObligatorio,
} from './errores-de-descuento.js';
import { esCondonable, esEmbargo, esVoluntario, type DatosDeDescuento } from './datos-de-descuento.js';
import { validarConstanciaYPlan } from './constancia-de-descuento.js';
import { esFechaIso } from './fecha-iso.js';
import { validarEnLaLiquidacion } from './reglas-de-la-liquidacion.js';

const PORCENTAJE = /^\d{1,3}(\.\d{1,4})?$/;

const entre = (texto: string | null, minimo: number, maximo: number): boolean =>
  texto !== null && texto.trim().length >= minimo && texto.trim().length <= maximo;

/** Un porcentaje: solo él, con hasta cuatro decimales, de más de 0 a 100. */
function validarPorcentaje(datos: DatosDeDescuento): void {
  const texto = datos.porcentaje;
  if (datos.cuotaCentavos !== null || texto === null || !PORCENTAJE.test(texto)) {
    throw new DescuentoInvalido('Escriba solo el porcentaje, con hasta cuatro decimales.');
  }
  const valor = Number(texto);
  if (!(valor > 0 && valor <= 100)) throw new DescuentoInvalido('El porcentaje va de más de 0 a 100.');
}

/** El vale del período es solo de anticipos y no lleva cuota: la sacan las planillas (§37.5 c). */
function validarVale(datos: DatosDeDescuento): void {
  if (datos.clase !== 'anticipo' || datos.cuotaCentavos !== null || datos.porcentaje !== null) {
    throw new DescuentoInvalido('El vale del período es solo de anticipos y no lleva cuota ni porcentaje.');
  }
}

/** La forma de la cuota: fija o tope mensual con su monto, o un porcentaje de la base; nunca las dos cosas. */
function validarForma(datos: DatosDeDescuento): void {
  if (datos.forma === 'porcentaje') return validarPorcentaje(datos);
  if (datos.forma === 'vale_del_periodo') return validarVale(datos);
  if (datos.porcentaje !== null || datos.cuotaCentavos === null || datos.cuotaCentavos <= 0) {
    throw new DescuentoInvalido('Escriba solo el monto de la cuota, mayor que cero.');
  }
}

/** Los datos del juzgado solo son de los embargos. */
function validarSinDatosDeEmbargo(datos: DatosDeDescuento): void {
  const sobra =
    datos.juzgado !== null ||
    datos.expediente !== null ||
    datos.fechaDeNotificacion !== null ||
    datos.alcanzaAguinaldoYBono14 ||
    datos.incluyeBonificacion;
  if (sobra)
    throw new DescuentoInvalido('El juzgado, el expediente y lo que alcanza la orden son solo de los embargos.');
}

/** Lo propio del embargo (juzgado, expediente y notificación) y que los demás descuentos no lo llevan. */
function validarEmbargo(datos: DatosDeDescuento): void {
  if (!esEmbargo(datos.clase)) return validarSinDatosDeEmbargo(datos);
  if (!entre(datos.juzgado, 1, 120)) throw new DescuentoInvalido('Escriba el juzgado (hasta 120 letras).');
  if (!entre(datos.expediente, 1, 60))
    throw new DescuentoInvalido('Escriba el número de expediente (hasta 60 letras).');
  if (datos.fechaDeNotificacion === null || !esFechaIso(datos.fechaDeNotificacion)) {
    throw new DescuentoInvalido('Escriba la fecha en que se notificó el embargo.');
  }
}

/** Los alimentos atrasados solo van con la clase de alimentos y con una fecha real. */
function validarAlimentosAtrasados(datos: DatosDeDescuento): void {
  const fecha = datos.alimentosAtrasadosDesde;
  if (fecha === null) return;
  if (datos.clase !== 'embargo_alimentos') {
    throw new DescuentoInvalido(
      'La fecha desde la que se deben alimentos atrasados es solo del embargo por alimentos.',
    );
  }
  if (!esFechaIso(fecha))
    throw new DescuentoInvalido('La fecha desde la que se deben alimentos atrasados no es válida.');
}

const plazoCorto = (periodos: number): AnticipoInvalido =>
  new AnticipoInvalido(
    `El anticipo se descuenta en ${periodos === 5 ? 'cinco' : periodos} períodos de pago o más. Para un plazo menor, el trabajador debe haberlo pedido y debe constar su autorización escrita.`,
  );

/** Solo el anticipo sin autorización tiene plazo mínimo; el vale del período lo cumple con su excedente. */
const exentoDePlazo = (datos: DatosDeDescuento): boolean =>
  datos.clase !== 'anticipo' || datos.autorizacionEscrita || datos.forma === 'vale_del_periodo';

/**
 * Un anticipo se descuenta en los períodos mínimos de su plan (cinco o más según la empresa, CT art. 99), venga de donde venga (formulario, Excel o
 * edición). Un plazo menor solo con la constancia de que el trabajador lo pidió. Un porcentaje de la base no se puede
 * relacionar con el monto adelantado, así que también exige esa constancia.
 * @throws AnticipoInvalido
 */
function validarPlazoDelAnticipo(datos: DatosDeDescuento): void {
  if (exentoDePlazo(datos)) return;
  const periodos = datos.periodosMinimosDelPlan ?? 5;
  if (datos.forma === 'porcentaje') throw plazoCorto(periodos);
  const minima = Math.ceil((datos.montoTotalCentavos ?? 0) / periodos);
  if ((datos.cuotaCentavos ?? 0) > minima) throw plazoCorto(periodos);
}

/**
 * Revisa lo escrito de un descuento programado: la forma de la cuota, el monto total, lo propio de los embargos y la
 * autorización de los voluntarios.
 * @throws DescuentoInvalido si un dato no cumple; DescuentoSinAutorizacion si un voluntario no la trae.
 */
export function validarDescuento(datos: DatosDeDescuento): DatosDeDescuento {
  if (!esFechaIso(datos.fechaDeInicio)) throw new DescuentoInvalido('La fecha de inicio no es válida.');
  validarForma(datos);
  if (datos.montoTotalCentavos !== null && datos.montoTotalCentavos <= 0) {
    throw new DescuentoInvalido('El monto total debe ser mayor que cero.');
  }
  if (esCondonable(datos.clase) && datos.montoTotalCentavos === null) throw new MontoTotalObligatorio();
  validarConstanciaYPlan(datos);
  validarPlazoDelAnticipo(datos);
  validarEmbargo(datos);
  validarAlimentosAtrasados(datos);
  validarEnLaLiquidacion(datos);
  if (esVoluntario(datos.clase) && !datos.autorizacionEscrita) throw new DescuentoSinAutorizacion();
  return datos;
}
