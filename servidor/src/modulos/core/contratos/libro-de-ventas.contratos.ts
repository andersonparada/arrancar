import type { RegularizacionEnEvento } from './cuentas-por-cobrar-ligas.contratos.js';
/**
 * Órdenes, avisos y eventos de `libro-de-ventas` (ver `mediador.contratos.ts`; diseño en
 * `docs/modulos/diseno-cuentas-por-cobrar-y-ventas.md` §10). Las órdenes las llaman los módulos de destino (Cuentas por
 * cobrar) desde sus pantallas; los avisos son de Libro de ventas y corren dentro de la transacción de quien avisa. Los
 * eventos de después de confirmar van al bus; el dinero siempre viaja en centavos enteros.
 */
import type { CobradoEnLaVenta } from './cuentas-por-cobrar-certificacion.contratos.js';

/** Los módulos a donde puede ir un documento del libro de ventas; sin destino, el documento no es cartera. */
export type DestinoDeDocumentoDeVenta = 'cuentas-por-cobrar';

/** Qué papel hace el documento en la deuda del cliente: la factura y la nota de débito la suben; las notas de crédito y de abono la bajan. */
export type ClaseDeDocumentoDeVenta = 'cargo' | 'abono';

export type TipoDeDocumentoDeVenta =
  | 'factura'
  | 'factura_cambiaria'
  | 'factura_pequeno_contribuyente'
  | 'factura_pequeno_contribuyente_electronico'
  | 'factura_contribuyente_agropecuario'
  | 'factura_primario_pecuario'
  | 'factura_especial_recibida'
  | 'nota_de_credito'
  | 'nota_de_debito'
  | 'nota_de_abono'
  | 'recibo';

export type { CausaDeAnulacionDeVenta } from './libro-de-ventas-causas.contratos.js';

/** La factura del sistema anterior que corrige una nota (no está en el libro de Arrancar). */
export interface FacturaAnteriorDeLaNotaDeVenta {
  serie: string | null;
  numero: string;
  /** `AAAA-MM-DD`. */
  fecha: string;
}

/** Lo que recibe la cartera en su orden `cuentas-por-cobrar.recibir_documento`. */
export interface DocumentoDeVentaParaDestino {
  documentoId: string;
  tipo: TipoDeDocumentoDeVenta;
  clase: ClaseDeDocumentoDeVenta;
  clienteId: string;
  /** La factura que corrige, en las notas. */
  documentoAfectadoId: string | null;
  facturaAnterior: FacturaAnteriorDeLaNotaDeVenta | null;
  /** `AAAA-MM-DD`. */
  fechaEmision: string;
  totalCentavos: number;
  moneda: string;
  /** Alguna línea es venta de un activo fijo (concepto de sistema). */
  tieneVentaDeActivo: boolean;
  /** Los cargos de control que esta factura regulariza: la cartera les traslada la deuda (§6.4; VCJ-9 lo envía). */
  sustituyeCargos?: string[];
}

/** De qué es lo pendiente fuera de la cartera: lo que el cliente debe (`cargo`) o lo que tiene a favor (§24.10-L1). */
export type ClaseSinCartera = 'por_cobrar_sin_cartera' | 'saldo_a_favor_sin_cartera';

/** Un documento del libro con dinero en «Clientes sin auxiliar» (o con saldo a favor) que aún no está en la cartera. */
export interface PendienteSinCartera {
  documentoId: string;
  clase: ClaseSinCartera;
  tipo: TipoDeDocumentoDeVenta;
  serie: string | null;
  numero: string;
  clienteId: string | null;
  clienteNombre: string | null;
  /** `AAAA-MM-DD`. */
  fechaEmision: string;
  totalCentavos: number;
  /** Lo que falta por cobrar (o queda a favor): es lo que entra a la cartera, no el total. */
  saldoCentavos: number;
  /** Por qué no puede entrar a la cartera; `null` si puede. */
  impedimento: string | null;
}

/** Las reglas de retención que un cliente le practica a la empresa (las nueve de Libro de compras y la de la tarjeta). */
export type ReglaDeRetencionRecibida =
  | 'iva_exportador_agropecuario'
  | 'iva_exportador'
  | 'iva_contribuyente_especial'
  | 'iva_otro_agente'
  | 'iva_sector_publico'
  | 'iva_pequeno_contribuyente'
  | 'isr_opcional_simplificado'
  | 'iva_factura_especial'
  | 'isr_factura_especial'
  | 'iva_tarjeta';

/** Una retención vigente y sin descontar de un cliente, tal como la ve la cartera al cobrar. */
export interface RetencionDelClienteParaDestino {
  retencionId: string;
  documentoId: string | null;
  /** Solo en las de un saldo inicial, que no traen documento. */
  referenciaDeSaldoInicial: string | null;
  regla: ReglaDeRetencionRecibida;
  impuesto: 'iva' | 'isr';
  montoCentavos: number;
  /** Con constancia, la retención está respaldada; sin ella, el cliente la descontó o la descontará sin papel. */
  constanciaId: string | null;
  /** Primer día del mes. */
  periodoDeAplicacion: string;
}

/** Un documento de venta del libro, tal como lo ve Ganadería al ligarlo a una venta de ganado. */
export interface DocumentoDeVentaEncontrado {
  documentoId: string;
  /** `AAAA-MM-DD`. */
  fechaEmision: string;
  cliente: string;
  totalCentavos: number;
  moneda: string;
}

export interface ResultadoDelAvisoDeAnulacion {
  avisos: string[];
  quedoDineroAFavor: boolean;
}

export interface GrupoPorAclarar {
  cantidad: number;
  montoCentavos: number;
}

/** Lo que no está en la cartera ni en la bandeja porque no se sabe si se debe (§24.8-B). */
export interface SinAclararDeCartera {
  /** Los grupos no se suman ni se restan entre sí: unos suben la deuda y otros la bajan. */
  facturas: GrupoPorAclarar;
  notasDeDebito: GrupoPorAclarar;
  notasDeCredito: GrupoPorAclarar;
  notasDeAbono: GrupoPorAclarar;
  /** Ventas sin cliente que la empresa no manda a la cartera: se informan sin alarma. */
  consumidorFinal: GrupoPorAclarar;
  /** Las notas de crédito y de abono que rebajan esas ventas: tampoco dan alarma. */
  notasAConsumidorFinal: GrupoPorAclarar;
  /** Facturas de contado cuya retención esperada se anuló o bajó, por la diferencia. */
  contadoConRetencion: GrupoPorAclarar;
  /** Documentos de contado anulados sin decir si el dinero se devolvió. */
  contadoAnulados: GrupoPorAclarar;
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /**
     * Busca un documento de venta vigente por su número de autorización FEL (Ganadería liga con él la venta de
     * ganado). Responde `null` si no hay ninguno; no lo marca ni lo cambia.
     */
    'libro-de-ventas.buscar_autorizacion': {
      datos: { autorizacion: string };
      respuesta: DocumentoDeVentaEncontrado | null;
    };
  }
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /** El destino marca el documento como procesado (`true`) o lo devuelve a pendiente (`false`). */
    /** Lo que hay fuera de la cartera: por cobrar y saldos a favor, con su saldo (bandeja «Por cobrar sin cartera»). */
    'libro-de-ventas.por_cobrar_sin_cartera': { datos: Record<string, never>; respuesta: PendienteSinCartera[] };
    /**
     * La cartera ingresa un pendiente: escribe la baja en `bajas_sin_cartera` por el saldo de ese momento, con el
     * documento bloqueado, y deja el documento con destino en la cartera (así sus notas, anulaciones y retenciones
     * llegan allá). Devuelve lo que se dio de baja.
     */
    'libro-de-ventas.dar_baja_sin_cartera': {
      datos: {
        documentoId: string;
        clase: ClaseSinCartera;
        /** El id que tendrá el documento en la cartera. */
        referenciaEnDestinoId: string;
        /** `AAAA-MM-DD`: el día del ingreso. */
        fecha: string;
      };
      respuesta: PendienteSinCartera;
    };
    'libro-de-ventas.sin_aclarar': { datos: Record<string, never>; respuesta: SinAclararDeCartera };
    'libro-de-ventas.marcar_procesado': { datos: { documentoId: string; procesado: boolean }; respuesta: void };
    /**
     * La cartera informa una retención que el cliente descontó: sobre un documento (`documentoId`) o sobre un saldo
     * inicial (`referenciaDeSaldoInicial`, `fecha` del documento de saldo inicial y `clienteId`). Respeta las reglas de
     * `RegistrarRetencionInformada` y devuelve sus avisos.
     */
    'libro-de-ventas.registrar_retencion_recibida': {
      datos: {
        documentoId?: string;
        referenciaDeSaldoInicial?: string;
        /** `AAAA-MM-DD`; con `referenciaDeSaldoInicial`. */
        fecha?: string;
        clienteId: string;
        regla: ReglaDeRetencionRecibida;
        baseCentavos: number;
        montoCentavos: number;
        motivo?: string;
      };
      respuesta: { retencionId: string; avisos: string[] };
    };
    /** La cartera marca la retención como descontada en un cobro (`cobroId` y `fecha`) o la devuelve a pendiente (`null`). */
    'libro-de-ventas.marcar_retencion_descontada': {
      datos: { retencionId: string; cobroId: string | null; fecha: string | null };
      /** `mesDeclarado`: al devolverla a pendiente, su mes está declarado y el control impide anularla sin reabrirlo. */
      respuesta: { mesDeclarado: boolean };
    };
    /** La regla de las retenciones pedidas que siguen vigentes (descontadas o no). */
    'libro-de-ventas.reglas_de_retenciones': {
      datos: { retencionIds: string[] };
      respuesta: Array<{ retencionId: string; regla: ReglaDeRetencionRecibida }>;
    };
    /** Las retenciones vigentes y sin descontar del cliente (de esos documentos, o todas si la lista va vacía). */
    'libro-de-ventas.retenciones_del_cliente': {
      datos: { clienteId: string; documentoIds: string[] };
      respuesta: RetencionDelClienteParaDestino[];
    };
  }
  interface AvisosEntreModulos {
    /**
     * Antes de anular: el destino revierte lo suyo o lanza su error (se deshace todo). Su manejador es idempotente.
     * Llega siempre, también con `destino` nulo (documento registrado directo en el libro): así Ganadería sabe que el
     * documento de una venta de ganado ya no vale.
     */
    'libro-de-ventas.documento_por_anular': {
      documentoId: string;
      destino: DestinoDeDocumentoDeVenta | null;
      motivo: string;
      /** El destino puede contestar aquí: avisos para quien anula y si quedó dinero a favor del cliente. */
      resultado?: ResultadoDelAvisoDeAnulacion;
    };
    /** Antes de eliminar: igual que el de anular. */
    'libro-de-ventas.documento_por_eliminar': { documentoId: string; destino: DestinoDeDocumentoDeVenta | null };
    /** Antes de anular una retención: la cartera lanza su error si ya la aplicó a un cobro. Su manejador es idempotente. */
    'libro-de-ventas.retencion_por_anular': { retencionId: string; destino: DestinoDeDocumentoDeVenta; motivo: string };
  }
}

/** Una línea del documento registrado, para Contabilidad. */
export interface LineaDeVentaRegistrada {
  conceptoDeIngresoId: string;
  claseFiscal: 'gravada' | 'exenta' | 'exportacion' | 'no_afecta';
  baseCentavos: number;
  ivaCentavos: number;
}

/** Una fila de la liquidación de un documento sin destino (§24.10-L): la clase de cargo o de abono y su monto. */
export interface LiquidacionEnEvento {
  clase: string;
  montoCentavos: number;
}

/** Eventos de después de confirmar, para Contabilidad y quien quiera escucharlos. */
declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    'libro-de-ventas.documento_registrado': {
      /** La nota que reemplaza a una rechazada: su contrapartida no es Clientes, sino lo que estaba por regularizar. */
      contraPorRegularizar?: boolean;
      documentoId: string;
      empresaId: string;
      tipo: TipoDeDocumentoDeVenta;
      clienteId: string | null;
      /** Primer día del mes. */
      periodo: string;
      fechaEmision: string;
      totalCentavos: number;
      moneda: string;
      destino: DestinoDeDocumentoDeVenta | null;
      lineas: LineaDeVentaRegistrada[];
      /** Lleva la venta de un activo fijo, que asienta Activos fijos; los eventos viejos no lo dicen. */
      tieneVentaDeActivo?: boolean;
      /** Cómo se liquidó un documento sin destino; vacío si va a la cartera o si nadie dijo cómo se cobró. */
      liquidacion: LiquidacionEnEvento[];
      /** Lo que suman las retenciones que nacieron con el documento; los eventos viejos no lo dicen. */
      retencionesCentavos?: number;
      /**
       * Solo en la factura certificada de una venta de contado sin ficha de cliente: el dinero entró con la venta y no
       * pasa por Clientes (suma el total).
       */
      cobradoEnLaVenta?: CobradoEnLaVenta[];
      /** Cubre ventas que ya estaban anotadas sin factura. */
      regulariza?: RegularizacionEnEvento;
    };
    'libro-de-ventas.documento_anulado': {
      documentoId: string;
      empresaId: string;
      destino: DestinoDeDocumentoDeVenta | null;
      fechaDeAnulacion: string;
      /** La contrapartida de la liquidación al anular (`momento = 'anulacion'`); vacía si no había o queda «por clasificar». */
      liquidacion: LiquidacionEnEvento[];
      /** Lo que ya había entrado a la cartera, por clase: lo anula ella y el libro no lo revierte. */
      resueltoPorLaCartera: Array<{ clase: ClaseSinCartera; montoCentavos: number }>;
    };
    'libro-de-ventas.documento_eliminado': {
      documentoId: string;
      empresaId: string;
      destino: DestinoDeDocumentoDeVenta | null;
    };
  }
}

export type { RegularizacionEnEvento };
