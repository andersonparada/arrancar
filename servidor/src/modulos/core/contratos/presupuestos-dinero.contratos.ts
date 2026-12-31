/**
 * Lo que cada módulo dice a Presupuestos para «Dinero por mes» (pregunta `presupuestos.dinero`): su dinero de hoy, lo que
 * ya se debe o le deben y los hechos que consumen lo previsto. Los montos van en quetzales y en centavos.
 */

export type SentidoDelDinero = 'entra' | 'sale';

export interface ConsultaDeDinero {
  /** `AAAA-MM-DD`. */
  hoy: string;
  /** Desde cuándo interesan los hechos: el primer día del mes más antiguo con algo previsto. */
  desde: string;
  /** Los permisos de quien consulta: deciden qué módulo contesta lo que es reservado. */
  permisos: ReadonlySet<string>;
}

export interface SaldoDeDinero {
  nombre: string;
  centavos: number;
}

export interface PagoPendiente {
  sentido: SentidoDelDinero;
  concepto: string;
  /** Cuándo se paga o se cobra (`AAAA-MM-DD`). */
  fecha: string;
  centavos: number;
  /** Solo lo que se cobra de una venta: a lo que se le restan las retenciones esperadas. */
  documentoDeVentaId?: string;
}

/** Lo que identifica un hecho y dice cuándo se registró: Presupuestos repasa todo en ese orden. */
export interface HechoRegistrado {
  /** El del documento. */
  id: string;
  /** Cuándo se registró (`momentoDeRegistro`); un documento corregido conserva el primero. */
  registradoEn: string;
}

/** Una venta o una planilla que ya ocurrió. */
export interface HechoDeDinero extends HechoRegistrado {
  clase: 'venta' | 'planilla';
  /** Solo en una nota: el documento que rebaja. */
  corrigeId?: string | null;
  /** Primer día del mes. */
  mes: string;
  /** Sin IVA. */
  baseCentavos: number;
  ivaCentavos: number;
  totalCentavos: number;
  /**
   * Lo que consume de lo previsto, sin IVA. No siempre es la base de los impuestos (`baseCentavos`): la nota de abono
   * rebaja lo vendido y no el impuesto, y la factura especial consume y no paga.
   */
  consumeCentavos: number;
  /** Solo en la planilla: la cuota patronal, que consume únicamente lo previsto de su mismo mes. */
  patronalCentavos?: number;
  /** De `totalCentavos`, lo exportado (tiene otra tasa en el régimen primario y pecuario). */
  exportacionCentavos: number;
}

/**
 * Dinero que se movió sin documento, o antes de él: también consume lo previsto. Nunca lo que ya se dice como venta,
 * planilla o compra del libro.
 */
export type DineroDirecto = HechoRegistrado & { mes: string; centavos: number } & (
    | { clase: 'gasto'; conceptoDeGastoId: string }
    | { clase: 'pago_bancario'; conceptoBancarioId: string }
    /**
     * `esCobroDeClientes`: el flujo de efectivo lo tiene como cobro a clientes. `esInteresOCargo`: el concepto pide
     * datos de intereses o es cargo del banco, así que no es una venta.
     */
    | { clase: 'cobro_bancario'; conceptoBancarioId: string; esCobroDeClientes: boolean; esInteresOCargo: boolean }
    /** Lo que un cliente adelantó y aún no se aplicó a una venta. */
    | { clase: 'anticipo' }
  );

export interface RetencionQueNosHacen {
  /** El mes en que se descuenta del impuesto (primer día). */
  mes: string;
  impuesto: 'iva' | 'isr';
  centavos: number;
  documentoDeVentaId: string | null;
  /** Todavía no se descontó de un cobro: lo que se cobre será menor. */
  pendienteDeCobro: boolean;
}

export interface SiembraConDinero {
  nombre: string;
  /** Nulo: la siembra no tiene presupuesto. */
  presupuestadoCentavos: number | null;
  gastadoCentavos: number;
  /** Lo previsto de este mes en adelante, por el mes en que se usa. */
  porMes: Array<{ mes: string; centavos: number }>;
  fechaDeCosecha: string | null;
  cantidadEsperada: string | null;
}

export interface AporteDeDinero {
  /** El permiso del módulo para ver el detalle; sin él solo se entrega el total por `titulo`. */
  permisoDeDetalle: string;
  titulo: string;
  saldos?: SaldoDeDinero[];
  pagos?: PagoPendiente[];
  hechos?: HechoDeDinero[];
  directos?: DineroDirecto[];
  retencionesQueNosHacen?: RetencionQueNosHacen[];
  siembras?: SiembraConDinero[];
  /** Quien consulta no ve todos los registros del módulo. */
  incompleto?: boolean;
}

declare module './mediador.contratos.js' {
  interface PreguntasEntreModulos {
    'presupuestos.dinero': { datos: ConsultaDeDinero; respuesta: AporteDeDinero | null };
  }
}
