import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { DatosDeDescuento } from './datos-de-descuento.js';
import { DanosEnMenosPlanillas } from './errores-de-constancia.js';
import { AnticipoInvalido } from './errores-de-descuento.js';

/** El piso de ley del plan (CT art. 99); la empresa solo lo sube. */
export const MINIMO_LEGAL_DE_PERIODOS = 5;

type Clasificacion = Pick<DatosDeDescuento, 'clase' | 'subtipoDeDeuda'>;

/** El anticipo y la deuda por daños (una responsabilidad civil) se amortizan en un mínimo de períodos (CT art. 99). */
export const llevaPlazoMinimo = ({ clase, subtipoDeDeuda }: Clasificacion): boolean =>
  clase === 'anticipo' || subtipoDeDeuda === 'danos';

const anticipoCorto = (periodos: number): AnticipoInvalido =>
  new AnticipoInvalido(
    `El anticipo se descuenta en ${periodos === MINIMO_LEGAL_DE_PERIODOS ? 'cinco' : periodos} períodos de pago o más. Para un plazo menor, el trabajador debe haberlo pedido y debe constar su autorización escrita.`,
  );

function plazoCorto(datos: DatosDeDescuento, periodos: number): AnticipoInvalido | DanosEnMenosPlanillas {
  if (datos.clase === 'anticipo') return anticipoCorto(periodos);
  const minima = Math.ceil((datos.montoTotalCentavos ?? 0) / periodos);
  return new DanosEnMenosPlanillas(periodos, datos.forma === 'porcentaje' ? null : deCentavos(minima));
}

/** Sin plazo que revisar: lo demás, lo que la persona pidió por escrito y el vale, que lo cumple con su excedente. */
const exentoDePlazo = (datos: DatosDeDescuento): boolean =>
  !llevaPlazoMinimo(datos) || datos.autorizacionEscrita || datos.forma === 'vale_del_periodo';

/**
 * Un anticipo o una deuda por daños se descuentan en los períodos mínimos de su plan (cinco o más según la empresa, CT
 * art. 99), vengan de donde vengan (formulario, Excel o edición). Un plazo menor solo si consta que la persona lo pidió
 * por escrito; aceptar el daño o una sentencia no es pedirlo. Un porcentaje de la base no se puede relacionar con el
 * monto, así que también exige esa petición.
 * @throws AnticipoInvalido o DanosEnMenosPlanillas
 */
export function validarPlazoDelPlan(datos: DatosDeDescuento): void {
  if (exentoDePlazo(datos)) return;
  const periodos = datos.periodosMinimosDelPlan ?? MINIMO_LEGAL_DE_PERIODOS;
  const minima = Math.ceil((datos.montoTotalCentavos ?? 0) / periodos);
  if (datos.forma === 'porcentaje' || (datos.cuotaCentavos ?? 0) > minima) throw plazoCorto(datos, periodos);
}
