import '../../../../core/contratos/cuentas-por-cobrar.contratos.js';
import '../../../../core/contratos/cuentas-por-cobrar-ventas.contratos.js';
import '../../../../core/contratos/cuentas-por-cobrar-certificacion.contratos.js';
import '../../../../core/contratos/cuentas-por-cobrar-dinero-guardado.contratos.js';
import '../../../../core/contratos/libro-de-ventas.contratos.js';
import '../../../../core/contratos/libro-de-ventas-notas-rechazadas.contratos.js';
import '../../../../core/contratos/cuentas-por-cobrar-notas-rechazadas.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  fechaDeOcurrencia,
  type EventoParaRegla,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';

type EventoDeVentas = Extract<keyof EventosDominio, `cuentas-por-cobrar.${string}` | `libro-de-ventas.${string}`>;

/**
 * Lo de Ventas y cobros y del Libro de ventas que Contabilidad todavía no sabe contabilizar. La llave de cada evento es
 * obligatoria: uno nuevo en los contratos no compila hasta que se decide si tiene regla o va aquí.
 */
const SIN_REGLA: Record<EventoDeVentas, true> = {
  'cuentas-por-cobrar.venta_registrada': true,
  'cuentas-por-cobrar.venta_entregada': true,
  'cuentas-por-cobrar.venta_anulada': true,
  'cuentas-por-cobrar.venta_certificada': true,
  'cuentas-por-cobrar.venta_sin_factura_ajustada': true,
  'cuentas-por-cobrar.devolucion_de_venta_registrada': true,
  'cuentas-por-cobrar.devolucion_de_venta_anulada': true,
  'cuentas-por-cobrar.cobro_registrado': true,
  'cuentas-por-cobrar.cobro_rechazado': true,
  'cuentas-por-cobrar.cobro_anulado': true,
  'cuentas-por-cobrar.retencion_desaplicada': true,
  'cuentas-por-cobrar.documento_ingresado_sin_auxiliar': true,
  'cuentas-por-cobrar.saldo_a_favor_aplicado': true,
  'cuentas-por-cobrar.saldo_a_favor_desaplicado': true,
  'cuentas-por-cobrar.ajuste_registrado': true,
  'cuentas-por-cobrar.ajuste_anulado': true,
  'cuentas-por-cobrar.castigo_registrado': true,
  'cuentas-por-cobrar.castigo_anulado': true,
  'cuentas-por-cobrar.recuperacion_registrada': true,
  'cuentas-por-cobrar.recuperacion_anulada': true,
  'cuentas-por-cobrar.devolucion_registrada': true,
  'cuentas-por-cobrar.devolucion_anulada': true,
  'cuentas-por-cobrar.deposito_de_efectivo_registrado': true,
  'cuentas-por-cobrar.deposito_de_efectivo_anulado': true,
  'cuentas-por-cobrar.salida_de_valores_registrada': true,
  'cuentas-por-cobrar.salida_de_valores_anulada': true,
  'cuentas-por-cobrar.entrada_de_valores_registrada': true,
  'cuentas-por-cobrar.entrada_de_valores_anulada': true,
  'cuentas-por-cobrar.ajuste_de_conteo_registrado': true,
  'cuentas-por-cobrar.ajuste_de_conteo_anulado': true,
  'libro-de-ventas.documento_registrado': true,
  'libro-de-ventas.documento_anulado': true,
  'libro-de-ventas.documento_eliminado': true,
  'libro-de-ventas.nota_rechazada_sin_efecto': true,
  'cuentas-por-cobrar.rebaja_rechazada_vuelta_a_cobrar': true,
};

interface Fechas {
  fecha?: string;
  fechaDeEmision?: string;
  fechaDeAnulacion?: string;
  fechaDeRechazo?: string;
}

/** La fecha del movimiento, o la de su anulación o rechazo; sin ninguna, el día en que ocurrió. */
export function fechaDelMovimiento(evento: EventoParaRegla): string {
  const { fechaDeAnulacion, fechaDeRechazo, fecha, fechaDeEmision } = datosDelEvento<Fechas>(evento);
  return fechaDeAnulacion ?? fechaDeRechazo ?? fecha ?? fechaDeEmision ?? fechaDeOcurrencia(evento);
}

export interface Explicacion {
  porQue: string;
  queHacer: string;
}

const POR_OMISION: Explicacion = {
  porQue: 'Contabilidad todavía no contabiliza este movimiento.',
  queHacer: 'Haga su partida y márquelo como resuelto.',
};

/** La factura ya pudo asentarse en Clientes al registrarse: repetirla duplicaría la deuda del cliente. */
const INGRESO_DE_FACTURA: Explicacion = {
  porQue: 'La factura entró a la cartera después de registrada.',
  queHacer: 'Si ya tiene su partida en Clientes, no haga otra: márquelo como resuelto. Si no, hágala y márquelo.',
};

function explicacionDe({ nombre, datos }: EventoParaRegla): Partial<Explicacion> {
  const deFactura = nombre === 'cuentas-por-cobrar.documento_ingresado_sin_auxiliar';
  return deFactura && (datos as { clase?: string }).clase === 'por_cobrar_sin_cartera' ? INGRESO_DE_FACTURA : {};
}

/** El plan de un movimiento que todavía no tiene partida propia. */
export function planSinRegla(evento: EventoParaRegla, explicacion: Partial<Explicacion> = {}) {
  const { porQue, queHacer } = { ...POR_OMISION, ...explicacion };
  const detalle = `${porQue} ${queHacer}`;
  return { tipo: 'sin_regla', fechaDelHecho: fechaDelMovimiento(evento), detalle } satisfies PlanDeHecho;
}

/** Deja a la vista, sin partida, lo que todavía no tiene regla. */
export class ReglaDeVentasSinRegla implements ReglaDeHecho {
  readonly nombres: readonly string[];

  constructor(conRegla: readonly string[] = []) {
    this.nombres = Object.keys(SIN_REGLA).filter((nombre) => !conRegla.includes(nombre));
  }

  planear(evento: EventoParaRegla): PlanDeHecho {
    return planSinRegla(evento, explicacionDe(evento));
  }
}
