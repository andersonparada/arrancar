import type { DocumentoDeVentaParaDestino } from './libro-de-ventas.contratos.js';

/**
 * Órdenes de `cuentas-por-cobrar` (ver `mediador.contratos.ts`). Por ahora, la que llama Libro de ventas al registrar
 * un documento que va a la cartera; el módulo que la atiende llega en CXC-1
 * (`docs/modulos/diseno-cuentas-por-cobrar-y-ventas.md` §10.1).
 */
/** Dónde quedó el dinero de un cobro hasta que otro hecho lo lleve al banco (§24.10-L4). */
export type DestinoDelDineroDeUnCobro =
  'banco' | 'caja' | 'valores_por_depositar' | 'tarjeta_por_liquidar' | 'sin_dinero';

/**
 * Dónde estaba el dinero de un cheque al rebotar; `sin_identificar` es un cheque de caja que ya salió del turno sin
 * que el banco lo debitara.
 */
export type DestinoDelDineroAlRechazar = DestinoDelDineroDeUnCobro | 'sin_identificar';

/** Lo que un cobro rebaja de un cargo, en centavos. */
export interface AplicacionDeCobroRegistrada {
  cargoId: string;
  montoCentavos: number;
}

/** Una retención recibida que el cobro descontó de un cargo, en centavos. */
export interface RetencionDeCobroRegistrada {
  retencionRecibidaId: string;
  cargoId: string;
  montoCentavos: number;
}

/** Saldo a favor de un recibo que se aplica (o se quita) de un cargo, en centavos; `cruceId` si cruzó clases. */
export interface MovimientoDeSaldoAFavor {
  empresaId: string;
  clienteId: string;
  cobroId: string;
  cargoId: string;
  montoCentavos: number;
  fecha: string;
  cruceId: string | null;
}

/** Una diferencia menor que bajó el saldo de un cargo. */
export interface AjusteRegistrado {
  empresaId: string;
  ajusteId: string;
  clienteId: string;
  documentoId: string;
  causa: string;
  montoCentavos: number;
  fecha: string;
}

/** Una devolución de saldo a favor: el movimiento de Bancos (nulo sin Bancos) y de qué saldos sale. */
export interface DevolucionRegistrada {
  empresaId: string;
  devolucionId: string;
  clienteId: string;
  fecha: string;
  montoCentavos: number;
  /** Con qué se entregó el dinero (Contabilidad elige la cuenta). */
  medio: 'efectivo' | 'cheque' | 'nota_de_debito' | 'transferencia' | 'tarjeta';
  referencia: string | null;
  movimientoId: string | null;
  origenes: Array<{ cobroId: string | null; abonoId: string | null; montoCentavos: number }>;
}

/** Eventos de después de confirmar, para Contabilidad y quien quiera escucharlos. */
declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /**
     * Un cobro quedó registrado: Bancos o Valores por depositar, más las retenciones por aplicar, contra Clientes y,
     * si sobró, Anticipos de clientes. Se publica dentro de la transacción del cobro.
     */
    'cuentas-por-cobrar.cobro_registrado': {
      cobroId: string;
      empresaId: string;
      clienteId: string;
      forma: string;
      medio: string | null;
      fecha: string;
      montoCentavos: number;
      movimientoId: string | null;
      destinoDelDinero: DestinoDelDineroDeUnCobro;
      aplicaciones: AplicacionDeCobroRegistrada[];
      retenciones: RetencionDeCobroRegistrada[];
      saldoAFavorCentavos: number;
      esAnticipo: boolean;
    };
    /**
     * El cheque de un cobro fue rechazado: lo aplicado vuelve a Clientes (las retenciones se quedan) contra donde estaba
     * el dinero. Sale uno por recibo, con el mismo movimiento de rechazo. Se publica dentro de su transacción.
     *
     * `aplicaciones`: lo que nació con el cobro y sigue vigente, en su cargo actual. `saldoAFavorCentavos`: el resto del
     * recibo, incluido lo que después se aplicó o cruzó. Cada una de esas aplicaciones vuelve en su propio
     * `saldo_a_favor_desaplicado`. Las aplicaciones y `saldoAFavorCentavos` suman siempre `montoCentavos`.
     * `fechaDeRechazo` es la del banco.
     */
    'cuentas-por-cobrar.cobro_rechazado': {
      cobroId: string;
      empresaId: string;
      clienteId: string;
      forma: string;
      medio: string | null;
      /** La venta cuyo pago originó el recibo; nula en un cobro de oficina o de cartera. */
      ventaId: string | null;
      fechaDeRechazo: string;
      montoCentavos: number;
      movimientoDeRechazoId: string | null;
      destinoDelDinero: DestinoDelDineroAlRechazar;
      aplicaciones: AplicacionDeCobroRegistrada[];
      saldoAFavorCentavos: number;
      esAnticipo: boolean;
    };
    /** Se quitó una retención ya aplicada: el cargo vuelve a deber ese monto desde `fecha`. */
    'cuentas-por-cobrar.retencion_desaplicada': {
      empresaId: string;
      clienteId: string;
      cobroId: string;
      cargoId: string;
      retencionRecibidaId: string;
      montoCentavos: number;
      fecha: string;
    };
    'cuentas-por-cobrar.cobro_anulado': {
      cobroId: string;
      empresaId: string;
      clienteId: string;
      montoCentavos: number;
      fechaDeAnulacion: string;
    };
    'cuentas-por-cobrar.saldo_a_favor_aplicado': MovimientoDeSaldoAFavor;
    /**
     * Revierte un `saldo_a_favor_aplicado` (o una aplicación quitada). `fecha` es el día en que se quitó; en un cheque
     * rechazado, la mayor entre la del rechazo y la de esa aplicación.
     */
    'cuentas-por-cobrar.saldo_a_favor_desaplicado': MovimientoDeSaldoAFavor;
    'cuentas-por-cobrar.ajuste_registrado': AjusteRegistrado;
    /** En un cheque rechazado, `fechaDeAnulacion` es la mayor entre la del rechazo y la del ajuste. */
    'cuentas-por-cobrar.ajuste_anulado': AjusteRegistrado & { fechaDeAnulacion: string };
    'cuentas-por-cobrar.devolucion_registrada': DevolucionRegistrada;
    'cuentas-por-cobrar.devolucion_anulada': DevolucionRegistrada & { fechaDeAnulacion: string };
  }
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /**
     * Recibe el documento registrado en el libro de ventas, dentro de su misma transacción; si lanza, no se registra
     * nada. Responde los avisos que no bloquean, que Libro de ventas suma a los suyos.
     */
    /**
     * Si la cartera acepta documentos nuevos (su interruptor está encendido). Solo se envía con el módulo activo
     * (`docs/modulos/diseno-ventas-y-caja.md` §24.6-B).
     */
    'cuentas-por-cobrar.admite_documentos_nuevos': { datos: Record<string, never>; respuesta: { admite: boolean } };
    'cuentas-por-cobrar.recibir_documento': { datos: DocumentoDeVentaParaDestino; respuesta: { avisos: string[] } };
  }
}

export {};
