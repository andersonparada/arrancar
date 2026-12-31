import type { ClaseSinCartera } from './libro-de-ventas.contratos.js';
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
  /** Desde cuándo cuenta en Clientes: la del cobro o, si es posterior, el día en que entró el cargo. */
  fecha: string;
}

/** Una retención recibida que el cobro descontó de un cargo, en centavos. */
export interface RetencionDeCobroRegistrada {
  retencionRecibidaId: string;
  cargoId: string;
  montoCentavos: number;
  /** Su fecha de efecto en Clientes, con la misma regla que las aplicaciones. No se guarda: se deduce. */
  fecha: string;
  /** De qué impuesto es; lo dice `cobro_registrado` para que Contabilidad elija la cuenta. */
  impuesto?: 'iva' | 'isr';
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

/** Un castigo de un saldo incobrable (Contabilidad elige estimación o gasto contra Clientes). */
export interface CastigoRegistrado {
  empresaId: string;
  castigoId: string;
  clienteId: string;
  documentoId: string;
  claseDelCargo: 'formal' | 'control';
  /** Lo devuelto de un cheque rechazado y «Otro cargo» no se proponen como gasto deducible. */
  tipoDelCargo: string;
  causa: string;
  regimenIsr: string;
  montoCentavos: number;
  fecha: string;
}

/** Lo recuperado de un castigo (ingreso; reabre el saldo del documento). */
export interface RecuperacionRegistrada extends Omit<CastigoRegistrado, 'causa'> {
  recuperacionId: string;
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
  /** De dónde salió el dinero; sin dato en los eventos anteriores, que Contabilidad no registra solos. */
  destinoDelDinero?: DestinoDelDineroDeUnCobro;
  /** La cuenta de la que salió, si fue por Bancos. */
  cuentaBancariaId?: string | null;
  origenes: Array<{ cobroId: string | null; abonoId: string | null; montoCentavos: number }>;
}

/** El cargo que nació por lo devuelto de un cheque rechazado. */
export interface CargoPorDevolucionDelRechazo {
  devolucionId: string;
  cargoId: string;
  fecha: string;
  montoCentavos: number;
}

/** Eventos de después de confirmar, para Contabilidad y quien quiera escucharlos. */
/** Algo que estaba en «Clientes sin auxiliar» (o a favor sin cartera) pasó a la cartera: pasa a Clientes en su fecha. */
export interface DocumentoIngresadoSinAuxiliarRegistrado {
  empresaId: string;
  /** El id del cargo o abono que nació en la cartera. */
  idEnCartera: string;
  /** El documento de Libro de ventas. */
  documentoId: string;
  clase: ClaseSinCartera;
  montoCentavos: number;
  fecha: string;
}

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
      /** A qué cuenta bancaria entró (depósito o nota ligada); nulo si el cobro no pasa por Bancos. */
      cuentaBancariaId: string | null;
      /** La venta de la que nace el recibo (§13.3); ausente o nulo en un cobro suelto. */
      ventaId?: string | null;
      /**
       * Solo en el recibo que nace al certificar una venta: la fecha de emisión de la factura, con la que se asienta todo.
       * `fecha` sigue siendo la del dinero, que es la que imprime el recibo.
       */
      fechaContable?: string;
      destinoDelDinero: DestinoDelDineroDeUnCobro;
      aplicaciones: AplicacionDeCobroRegistrada[];
      retenciones: RetencionDeCobroRegistrada[];
      /**
       * Lo que sobra después de aplicar todo. El saldo a favor en la fecha del cobro es este sobrante más las
       * aplicaciones con `fecha` posterior a la del cobro.
       */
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
     * `fechaDeRechazo` es la del banco. La `fecha` de cada aplicación es desde cuándo vuelve a deberse: la mayor entre la
     * del rechazo y la que tenía, porque ninguna reversa sale antes de lo que revierte. En la fecha del rechazo sale de
     * Anticipos `saldoAFavorCentavos` más las aplicaciones con `fecha` posterior, como en `cobro_registrado`.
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
      /**
       * Lo que ya se le había devuelto al cliente de este cheque y vuelve a deber (CXC-5d). `saldoAFavorCentavos` lo
       * incluye: esa parte va a Clientes desde la `fecha` de su cargo y no el día del rechazo; lo libre que nunca se
       * devolvió va contra Anticipos de clientes.
       */
      devoluciones: CargoPorDevolucionDelRechazo[];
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
      impuesto?: 'iva' | 'isr';
    };
    'cuentas-por-cobrar.cobro_anulado': {
      cobroId: string;
      empresaId: string;
      clienteId: string;
      /** La forma del cobro: una `nota_ligada` no carga ni abona el banco, ya lo hizo su movimiento. */
      forma: string;
      movimientoId: string | null;
      cuentaBancariaId: string | null;
      /** Cómo se anuló la nota en Bancos; nulo si no se anuló ninguna. */
      anulacionEnBancos: 'sin_inverso' | 'con_inverso' | null;
      /**
       * La fecha de esa anulación en Bancos: la del inverso, o la de la nota si se anuló sin él. La línea del banco va
       * con ella; lo demás, con `fechaDeAnulacion`. Nula si no se anuló ninguna. Cómo cuadra la partida cuando las dos
       * difieren lo define `contador-guatemala` en VCJ-12 (diseño del dinero guardado, §22).
       */
      fechaEnBancos: string | null;
      montoCentavos: number;
      fechaDeAnulacion: string;
      /** La venta de la que nació el recibo; nulo en un cobro suelto. */
      ventaId: string | null;
      /** Lo que se revierte: con qué se recibió, dónde quedó, qué abonaba y lo que seguía a favor. */
      medio: string | null;
      destinoDelDinero: DestinoDelDineroDeUnCobro;
      aplicaciones: AplicacionDeCobroRegistrada[];
      retenciones: RetencionDeCobroRegistrada[];
      saldoAFavorCentavos: number;
      esAnticipo: boolean;
      /** Recibo sin caja anulado con su venta: con qué se regresó; sin él, volvió como entró. */
      devueltoCon?: string;
    };
    'cuentas-por-cobrar.documento_ingresado_sin_auxiliar': DocumentoIngresadoSinAuxiliarRegistrado;
    'cuentas-por-cobrar.saldo_a_favor_aplicado': MovimientoDeSaldoAFavor;
    /**
     * Revierte un `saldo_a_favor_aplicado` (o una aplicación quitada). `fecha` es el día en que se quitó; en un cheque
     * rechazado, la mayor entre la del rechazo y la de esa aplicación.
     */
    'cuentas-por-cobrar.saldo_a_favor_desaplicado': MovimientoDeSaldoAFavor;
    'cuentas-por-cobrar.ajuste_registrado': AjusteRegistrado;
    /** En un cheque rechazado, `fechaDeAnulacion` es la mayor entre la del rechazo y la del ajuste. */
    'cuentas-por-cobrar.ajuste_anulado': AjusteRegistrado & { fechaDeAnulacion: string };
    'cuentas-por-cobrar.castigo_registrado': CastigoRegistrado;
    'cuentas-por-cobrar.castigo_anulado': CastigoRegistrado & { fechaDeAnulacion: string };
    'cuentas-por-cobrar.recuperacion_registrada': RecuperacionRegistrada;
    'cuentas-por-cobrar.recuperacion_anulada': RecuperacionRegistrada & { fechaDeAnulacion: string };
    'cuentas-por-cobrar.devolucion_registrada': DevolucionRegistrada;
    /** `cargosAnulados`: lo devuelto que se cobraba por un cheque rechazado deja de deberse. */
    'cuentas-por-cobrar.devolucion_anulada': DevolucionRegistrada & {
      fechaDeAnulacion: string;
      cargosAnulados: Array<{ cargoId: string; montoCentavos: number }>;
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

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /**
     * Cambia la forma de descargar de los platillos de un artículo cuando su receta cambia de forma (`PRODUCCION.md`
     * §7.5). Lo ya vendido no cambia: cada línea guardó la suya. Con `aplicar: false` (quien lo pide no puede editar
     * productos) solo responde cuáles faltan.
     */
    /**
     * El precio de venta de cada artículo que tiene **un solo** producto activo de precio fijo; los demás no vienen.
     * Solo lee: Producción reparte con él el costo de lo que da varios productos.
     */
    'cuentas-por-cobrar.precios_de_articulos': {
      datos: { articuloIds: string[] };
      respuesta: { precios: Array<{ articuloId: string; precio: string; claseFiscal: 'gravada' | 'exenta' }> };
    };
    'cuentas-por-cobrar.cambiar_descarga_de_producto': {
      datos: { articuloId: string; descarga: 'existencia' | 'receta'; aplicar: boolean };
      /** Los nombres de los que cambiaron o faltan por cambiar. */
      respuesta: { productos: string[] };
    };
  }
}
