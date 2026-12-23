import type { DocumentoDeVentaParaDestino } from './libro-de-ventas.contratos.js';

/**
 * Órdenes de `cuentas-por-cobrar` (ver `mediador.contratos.ts`). Por ahora, la que llama Libro de ventas al registrar
 * un documento que va a la cartera; el módulo que la atiende llega en CXC-1
 * (`docs/modulos/diseno-cuentas-por-cobrar-y-ventas.md` §10.1).
 */
/** Dónde quedó el dinero de un cobro hasta que otro hecho lo lleve al banco (§24.10-L4). */
export type DestinoDelDineroDeUnCobro =
  'banco' | 'caja' | 'valores_por_depositar' | 'tarjeta_por_liquidar' | 'sin_dinero';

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
     * El cheque de un cobro fue rechazado: lo aplicado vuelve a Clientes (las retenciones se quedan) contra Bancos o
     * Valores por depositar. Se publica dentro de su transacción.
     */
    'cuentas-por-cobrar.cobro_rechazado': {
      cobroId: string;
      empresaId: string;
      clienteId: string;
      forma: string;
      fechaDeRechazo: string;
      montoCentavos: number;
      movimientoDeRechazoId: string | null;
      destinoDelDinero: DestinoDelDineroDeUnCobro;
      aplicaciones: AplicacionDeCobroRegistrada[];
    };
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
