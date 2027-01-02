/**
 * Órdenes de `libro-de-ventas` para la venta con factura hecha en otro sistema (VCJ-9 corta, ver
 * `docs/modulos/diseno-ventas-y-caja.md`). Las manda Cuentas por cobrar dentro de la transacción de la venta, así que si
 * el libro rechaza algo no queda nada. No piden permiso: lo exige la ruta de la venta.
 */

import type { CobradoEnLaVenta } from './cuentas-por-cobrar-certificacion.contratos.js';

/** Las facturas que emite quien vende: ni notas, ni recibos, ni la factura especial que emite el comprador. */
export type TipoDteDeUnaVenta = 'FACT' | 'FCAM' | 'FPEQ' | 'FCAP' | 'FARP' | 'FCRP' | 'FPEC' | 'FCPC';

export interface LineaDeFacturaDeUnaVenta {
  conceptoDeIngresoId: string;
  descripcion: string | null;
  /** Con el IVA incluido. */
  totalCentavos: number;
  /** Sin dato, `gravada`. */
  claseFiscal?: 'gravada' | 'exenta' | 'exportacion' | 'no_afecta' | null;
  /** Bien o servicio según lo vendido; sin dato, el del concepto. */
  tipo?: 'bien' | 'servicio' | null;
}

/** La factura tal como se transcribe desde la venta. */
export interface FacturaDeUnaVenta {
  tipoDte: TipoDteDeUnaVenta;
  serie: string;
  numero: string;
  autorizacionFel: string;
  /** `AAAA-MM-DD`; no puede ser futura ni anterior al inicio. */
  fechaEmision: string;
  /** El día de la entrega: si cae en un mes anterior al de la emisión, el IVA se queda en ese mes. */
  fechaDelImpuesto?: string | null;
  /** Nulo solo en la certificada de contado a consumidor final sin ficha: no va a la cartera. */
  clienteId: string | null;
  localidadId: string | null;
  lineas: LineaDeFacturaDeUnaVenta[];
  /** Quien vende confirmó un tipo que no es el del régimen del mes. */
  tipoConfirmado?: boolean;
  /**
   * La factura es de ventas ya anotadas sin factura (VCJ-9): no nace de una venta nueva y se anula desde el libro.
   */
  ventasAnotadas?: string[] | null;
  /** Quien vende dijo que es otra venta; queda en la auditoría. */
  esOtraVenta?: boolean;
  motivoDelImpuesto?: string | null;
  /** Es la factura de las ventas pequeñas del día (D1-i), y por qué no cuadra o cubre varios días. */
  facturaDelDia?: boolean;
  motivoDeLaFacturaDelDia?: string | null;
  /** Lo que sigue solo lo manda la venta que se certifica: el receptor y el IVA que dice el DTE. */
  receptor?: ReceptorDelDte;
  /** Sin dato, el calculado. */
  ivaDelDteCentavos?: number | null;
  /** El dinero recibido sin ficha de cliente: no deja recibo y Contabilidad lo cuenta con la factura. */
  cobradoEnLaVenta?: CobradoEnLaVenta[];
  /** Registrarla en su mes aunque ya esté declarado, con este motivo. Nunca se cambia de mes (§8.2). */
  motivoDelMesDeclarado?: string | null;
}

export interface ReceptorDelDte {
  tipoDeIdentificacion: 'nit' | 'cui' | 'cf';
  nit: string;
  nombre: string;
}

/** La factura que se va a certificar desde una venta, todavía sin serie ni número. */
export interface RevisionDeFacturaPorEmitir {
  tipoDte: TipoDteDeUnaVenta;
  /** `AAAA-MM-DD`. */
  fechaEmision: string;
  /** Nulo: consumidor final sin ficha, que no retiene. */
  clienteId: string | null;
  lineas: LineaDeFacturaDeUnaVenta[];
}

/** Lo que dice el libro sobre las facturas que caben en el régimen de la empresa en una fecha de emisión. */
export interface TiposDeFacturaEnLaFecha {
  regimenIva: string | null;
  /** El que conviene dejar escrito; `null` si no se puede adivinar. */
  propuesto: string | null;
  ofrecidos: string[];
  /** Por qué no cabe ninguno. */
  motivoSinTipos: string | null;
  /** Por cada tipo que no cabe pero se admite confirmándolo, qué decirle al usuario. */
  avisos: Record<string, string>;
  /** El mes de la fecha ya cerró en Contabilidad: se pide confirmar antes de registrar. */
  avisoDeMesCerrado?: string;
}

export interface FacturaDeUnaVentaRegistrada {
  documentoId: string;
  /** Como quedaron guardados (en mayúsculas): la certificación de la venta debe decir lo mismo. */
  serie: string;
  numero: string;
  totalCentavos: number;
  ivaCentavos: number;
  /** Lo que se espera que el cliente retenga de esta factura; 0 si no retiene. */
  retencionesCentavos: number;
  avisos: string[];
}

/**
 * La nota sobre la factura de una venta: la que rebaja (devolución o rebaja), hecha aquí o en otro sistema, o la de
 * débito que pide el certificador.
 */
export interface NotaDeUnaVenta {
  tipoDte: 'NCRE' | 'NABN' | 'NDEB';
  serie: string;
  numero: string;
  autorizacionFel: string;
  /** `AAAA-MM-DD`. */
  fechaEmision: string;
  clienteId: string;
  /** La factura que corrige, en el libro. */
  documentoDeLaFacturaId: string;
  /** El IVA que dice el DTE; sin dato, el calculado. */
  ivaDelDteCentavos: number | null;
  lineas: LineaDeFacturaDeUnaVenta[];
  /** Solo la certificada: el receptor que dice el DTE de la nota. Sin dato, el de la ficha. */
  receptor?: ReceptorDelDte;
  /** Como en la factura: registrarla en su mes aunque ya esté declarado (§8.2). */
  motivoDelMesDeclarado?: string | null | undefined;
  /**
   * La que se emite en lugar de una que la SAT rechazó: lo del cliente ya se rebajó con aquella, así que no vuelve a la
   * cartera y en Contabilidad descarga lo que quedó por regularizar.
   */
  reemplazaNotaRechazada?: boolean;
}

/** La nota que la SAT rechazó deja de rebajar el IVA; lo del cliente no se toca. */
export interface NotaRechazadaSinEfecto {
  documentoId: string;
  motivo: string;
  /** Sin él, en un mes ya declarado no se hace nada: lo confirma una persona. */
  motivoDelMesDeclarado?: string | null | undefined;
}

/** Lo que hay que revisar antes de emitir en un mes distinto al del impuesto. */
export interface RevisionDelMesDelImpuesto {
  /** `AAAA-MM-DD`, el día de la entrega. */
  fechaDelImpuesto: string;
  /** `AAAA-MM-DD`, la de la factura que se va a emitir. */
  fechaDeEmision: string;
  lineas: LineaDeFacturaDeUnaVenta[];
}

/**
 * La factura que la SAT rechazó y la que sale en su lugar. En el mismo mes, el documento cambia de numeración; en otro,
 * se queda como estaba (con su mes y sus montos) y guarda los datos de la sustituta.
 */
export interface SustitucionDeFactura {
  documentoId: string;
  serie: string;
  numero: string;
  autorizacionFel: string;
  /** `AAAA-MM-DD`, no anterior a la de la rechazada. */
  fechaEmision: string;
  motivoDelMesDeclarado?: string | null | undefined;
}

export interface AnulacionDeFacturaDeUnaVenta {
  documentoId: string;
  /** `fel_anulada_en_la_sat` deja ocupada la factura; `error_de_captura` permite registrarla de nuevo. */
  causa: 'fel_anulada_en_la_sat' | 'error_de_captura' | 'rechazada_por_la_sat';
  motivo: string;
  /** La fecha en que la SAT la anuló; obligatoria con esa causa y sin efecto con la otra. */
  fechaDeAnulacion: string | null;
  /** La SAT anuló y el mes ya se declaró: con su motivo se anula en ese mes aunque el control lo bloquee. */
  motivoDelMesDeclarado?: string | null | undefined;
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    'libro-de-ventas.tipos_de_factura': { datos: { fecha: string }; respuesta: TiposDeFacturaEnLaFecha };
    /**
     * Antes de vender con certificador: los conceptos deben servir y devuelve lo que se espera que el cliente retenga.
     * No guarda nada.
     */
    'libro-de-ventas.revisar_factura_por_emitir': {
      datos: RevisionDeFacturaPorEmitir;
      respuesta: { retencionesCentavos: number };
    };
    /** Anota la factura en el libro con destino en la cartera, que crea su único cargo. */
    'libro-de-ventas.registrar_documento': { datos: FacturaDeUnaVenta; respuesta: FacturaDeUnaVentaRegistrada };
    /** Anota la nota de una venta con destino en la cartera, que crea su abono (y lo aplica) o su cargo. */
    'libro-de-ventas.registrar_nota_de_una_venta': { datos: NotaDeUnaVenta; respuesta: FacturaDeUnaVentaRegistrada };
    /** `hecho` es falso si el mes está declarado y nadie lo confirmó. */
    'libro-de-ventas.dejar_nota_sin_efecto': {
      datos: NotaRechazadaSinEfecto;
      respuesta: { hecho: boolean; avisos: string[] };
    };
    /** Antes de pedir la nota de una devolución: lo que hay que avisar de ella. No guarda nada. */
    'libro-de-ventas.avisar_de_nota_de_una_venta': {
      datos: { documentoId: string; tipoDte: NotaDeUnaVenta['tipoDte']; fechaEmision: string };
      respuesta: { avisos: string[] };
    };
    /**
     * Antes de pedir al certificador que anule la factura de una venta: debe poder anularse en el libro (sin notas
     * vigentes ni mes declarado y bloqueado). Devuelve hasta cuándo admite la SAT anularla y lo que hay que avisar.
     */
    'libro-de-ventas.revisar_anulacion_de_factura': {
      datos: { documentoId: string };
      respuesta: { venceEl: string; avisos: string[] };
    };
    /**
     * Antes de emitir en otro mes: el régimen de IVA no puede haber cambiado. Dice si la venta lleva servicios, que sin
     * cobrar no se sabe en qué mes deben el IVA.
     */
    'libro-de-ventas.revisar_mes_del_impuesto': {
      datos: RevisionDelMesDelImpuesto;
      respuesta: { hayServicios: boolean };
    };
    /** Sustituye la rechazada por la SAT: sin segundo ingreso, cargo ni salida. */
    'libro-de-ventas.sustituir_documento': {
      datos: SustitucionDeFactura;
      respuesta: { serie: string; numero: string };
    };
    /** Anula la factura que nació de una venta: el único camino, porque desde el libro se rechaza. */
    'libro-de-ventas.anular_documento': {
      datos: AnulacionDeFacturaDeUnaVenta;
      respuesta: { fechaDeAnulacion: string; avisos: string[] };
    };
  }
}

export {};
