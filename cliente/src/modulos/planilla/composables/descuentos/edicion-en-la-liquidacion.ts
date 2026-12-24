import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { Descuento, FormaDeDescuento, MedidaEnLaLiquidacion } from '../../servicios/descuentos.tipos';

/** Lo que pide la ventana de un embargo sobre cómo se retiene en el finiquito, como texto. */
export interface EdicionEnLaLiquidacion {
  enLaLiquidacion: MedidaEnLaLiquidacion | null;
  montoEnLaLiquidacion: string;
  alcanzaIndemnizacion: boolean;
}

/** La medida sin elegir: la ventana de un embargo nuevo no propone ninguna. */
export const enLaLiquidacionVacia = (): EdicionEnLaLiquidacion => ({
  enLaLiquidacion: null,
  montoEnLaLiquidacion: '',
  alcanzaIndemnizacion: false,
});

/** La medida registrada en el descuento, como se escribe en la ventana. */
export const enLaLiquidacionDe = (descuento: Descuento): EdicionEnLaLiquidacion => ({
  enLaLiquidacion: descuento.enLaLiquidacion,
  montoEnLaLiquidacion: textoDeEdicion(descuento.montoEnLaLiquidacion),
  alcanzaIndemnizacion: descuento.alcanzaIndemnizacion,
});

export const NOMBRES_DE_MEDIDA: Record<MedidaEnLaLiquidacion, string> = {
  hasta_el_limite: 'Hasta el límite de la ley',
  monto_ordenado: 'Un monto que la orden fija',
  no_alcanza: 'La orden no alcanza el finiquito',
  porcentaje_de_la_orden: 'El porcentaje de la orden',
  lo_que_falta_del_mes: 'Solo lo que falte de la cuota del mes',
};

/** Qué hace el finiquito con cada medida, para que quien registra la elija leyendo la orden. */
export const AYUDA_DE_MEDIDA: Record<MedidaEnLaLiquidacion, string> = {
  hasta_el_limite:
    'Elíjala solo si la orden manda retener del finiquito todo lo que la ley permita, o el porcentaje máximo. Si la orden solo fija una cuota por mes, no la use. La cuota del mes no limita esta retención.',
  monto_ordenado:
    'La orden fija cuánto retener del finiquito: escriba ese monto. Se retiene aparte de la cuota del mes.',
  no_alcanza:
    'La orden habla solo del salario ordinario: del finiquito no se retiene nada, pero se avisa que el embargo sigue vigente. Si la orden no es clara, consulte al juzgado antes de pagar.',
  lo_que_falta_del_mes:
    'La orden solo manda cubrir la cuota de cada mes: del finiquito se retiene lo que la planilla del mes no alcanzó a cubrir. Solo sirve cuando la orden se descuenta con tope por mes.',
  porcentaje_de_la_orden:
    'Del finiquito se retiene el mismo porcentaje de la orden. Solo sirve cuando la orden se descuenta como porcentaje.',
};

export const MENSAJE_DE_LA_MEDIDA =
  'Elija cómo se retiene en el finiquito, según lo que dice la orden. Sin esto se podría retener de menos o de más.';

export const opcionesDeMedida: { valor: MedidaEnLaLiquidacion; texto: string }[] = (
  Object.entries(NOMBRES_DE_MEDIDA) as [MedidaEnLaLiquidacion, string][]
)
  .map(([valor, texto]) => ({ valor, texto }))
  .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

/** Lo que muestra la ventana según la medida elegida: el monto solo con «monto ordenado»; la indemnización, solo en alimentos que alcanzan el finiquito. */
export function camposDeLaMedida(edicion: EdicionEnLaLiquidacion, esAlimentos: boolean) {
  return {
    pideMonto: edicion.enLaLiquidacion === 'monto_ordenado',
    pideIndemnizacion: esAlimentos && edicion.enLaLiquidacion !== null && edicion.enLaLiquidacion !== 'no_alcanza',
  };
}

const ES_MONTO = /^\d+(\.\d{1,2})?$/;

/** Lo que falta de la medida, dicho como corregirlo. */
export function erroresEnLaLiquidacion(
  edicion: EdicionEnLaLiquidacion & { forma: FormaDeDescuento },
): Record<string, string> {
  if (edicion.enLaLiquidacion === null) return { enLaLiquidacion: MENSAJE_DE_LA_MEDIDA };
  if (edicion.enLaLiquidacion === 'lo_que_falta_del_mes' && edicion.forma !== 'monto_mensual') {
    return { enLaLiquidacion: 'Esta opción solo sirve cuando la orden se descuenta con tope por mes.' };
  }
  if (edicion.enLaLiquidacion !== 'monto_ordenado') return {};
  const monto = textoONulo(sinMiles(edicion.montoEnLaLiquidacion));
  if (monto === null) return { montoEnLaLiquidacion: 'Escriba el monto que la orden manda retener del finiquito.' };
  return ES_MONTO.test(monto) && Number(monto) > 0
    ? {}
    : { montoEnLaLiquidacion: 'Escriba un monto mayor que cero con hasta dos decimales, por ejemplo 1500.50.' };
}

/** Lo que viaja al servidor: solo lo que la medida usa; fuera de los embargos, nada. */
export function datosEnLaLiquidacion(edicion: EdicionEnLaLiquidacion, esEmbargo: boolean, esAlimentos: boolean) {
  if (!esEmbargo) return { enLaLiquidacion: null, montoEnLaLiquidacion: null, alcanzaIndemnizacion: false };
  const campos = camposDeLaMedida(edicion, esAlimentos);
  return {
    enLaLiquidacion: edicion.enLaLiquidacion,
    montoEnLaLiquidacion: campos.pideMonto ? textoONulo(sinMiles(edicion.montoEnLaLiquidacion)) : null,
    alcanzaIndemnizacion: campos.pideIndemnizacion && edicion.alcanzaIndemnizacion,
  };
}
