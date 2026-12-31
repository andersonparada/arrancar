/**
 * Órdenes y aviso de Factura electrónica para los módulos que emiten (ver `mediador.contratos.ts`). Las órdenes corren
 * dentro de la transacción del dueño del documento: si se deshace, la solicitud tampoco queda.
 */
import type { DocumentoNeutral } from './facturacion-fel.contratos.js';
import './mediador.contratos.js';

/** El registro del módulo emisor al que pertenece una solicitud. */
export interface DuenoDeSolicitud {
  /** `<modulo>.<plural>`. */
  recurso: string;
  documentoId: string;
}

export interface PedidoDeEmision extends DuenoDeSolicitud {
  conexionId: string;
  documento: DocumentoNeutral;
  topeDeConsumidorFinalCentavos: number;
  /** Solo en las notas: la instalación admite la nota a consumidor final. */
  notaAConsumidorFinal?: boolean;
  /** La solicitud rechazada o cancelada que esta sustituye. */
  reemplazaAId?: string | null;
}

/** Otra vez, con los mismos datos, lo que la SAT rechazó después de certificarlo (una nota). */
export interface PedidoDeEmisionDeNuevo extends DuenoDeSolicitud {
  /** La rechazada por la SAT. */
  solicitudId: string;
  /** `aaaa-mm-ddThh:mm:ss-06:00`, la de la nueva. */
  emitidoEn: string;
  topeDeConsumidorFinalCentavos: number;
  notaAConsumidorFinal: boolean;
}

export interface PedidoDeAnulacion extends DuenoDeSolicitud {
  /** La solicitud que certificó el documento: se anula por su misma conexión. */
  solicitudId: string;
  /** `aaaa-mm-ddThh:mm:ss-06:00`. */
  anuladoEn: string;
  motivo: string;
}

export interface EstadoDeLaSolicitudFel {
  solicitudId: string;
  operacion: 'emitir' | 'anular';
  estado:
    'pendiente' | 'enviando' | 'incierta' | 'recibida' | 'en_revision' | 'certificada' | 'rechazada' | 'cancelada';
  autorizacion: string | null;
  serie: string | null;
  numero: string | null;
  motivoDeRechazo: string | null;
}

/** La última solicitud de factura de un documento, como la lee su dueño para decir en qué va. */
export interface SolicitudDelDocumento {
  solicitudId: string;
  /** La conexión por la que salió: sus notas salen por la misma. */
  conexionId: string;
  estado: EstadoDeLaSolicitudFel['estado'];
  motivoDeRevision: 'sin_respuesta' | 'no_coincide' | 'ilegible' | null;
  motivoDeRechazo: string | null;
  motivoDeLaSat: string | null;
  /** Certificada que todavía no se ha podido registrar. */
  errorDeEntrega: string | null;
  serie: string | null;
  numero: string | null;
  autorizacion: string | null;
  esDePractica: boolean;
  /** No va a salir sola: la conexión está detenida. */
  conexionDetenida: boolean;
  tienePdf: boolean;
  tieneXml: boolean;
  /** Rechazada que ya se corrigió, se descartó o cuyo documento se anuló. */
  atendida: boolean;
}

export interface ArchivoDeFactura {
  contenido: Buffer;
  /** Con «PRACTICA-SIN-VALIDEZ-FISCAL» si la conexión es de práctica. */
  nombre: string;
  tipoMime: 'application/pdf' | 'application/xml';
}

export interface DteCertificado {
  emitidoEn: Date;
  codigoDeEstablecimiento: string;
  nitDelEmisor: string;
  /** El IVA total del XML, redondeado una sola vez a centavos. */
  ivaCentavos: number;
}

/** Lo que se le entrega al dueño cuando su solicitud termina. */
export interface SolicitudResuelta extends DuenoDeSolicitud {
  solicitudId: string;
  operacion: 'emitir' | 'anular';
  resultado: 'certificada' | 'rechazada';
  autorizacion: string | null;
  serie: string | null;
  numero: string | null;
  certificadoEn: Date | null;
  nitDelCertificador: string | null;
  nombreDelCertificador: string | null;
  xmlArchivoId: string | null;
  captura: 'automatica' | 'manual';
  codigoDeRechazo: string | null;
  motivoDeRechazo: string | null;
  /** Lo que dice el XML certificado de una emisión; nulo en un rechazo o una anulación. */
  dte: DteCertificado | null;
  /** Alguien pidió registrarla en su mes aunque ya esté declarado; su motivo. */
  motivoDelMesDeclarado: string | null;
  /**
   * El dueño del `recurso` la llama cuando ya la registró. Sin esto no se da por entregada y se vuelve a avisar: por
   * eso registrar dos veces la misma `solicitudId` no debe duplicar nada.
   */
  acusarRecibo(): void;
}

declare module './mediador.contratos.js' {
  interface PreguntasEntreModulos {
    /**
     * Antes de marcar una empresa como de práctica: cada módulo emisor dice qué tiene ya registrado con efecto real
     * (`null` = nada). Se pregunta a todos los instalados.
     */
    'facturacion-fel.actividad_de_practica': { datos: Record<string, never>; respuesta: string | null };
    /**
     * La bandeja pregunta de qué documentos puede hablar: cada módulo emisor responde los suyos que quien mira ve, con
     * el nombre que les da (`null` = ese recurso no es suyo).
     */
    /** La base legal de cada exención del IVA, para elegirla al escribir un producto exento. */
    'facturacion-fel.escenarios_de_exencion': {
      datos: Record<string, never>;
      respuesta: { numero: number; texto: string }[];
    };
    /**
     * La bandeja de la SAT pregunta cuáles de esas autorizaciones son de una factura rechazada que ya tiene su
     * sustituta certificada: registrarlas sería un segundo ingreso. Responde también con el módulo apagado.
     */
    'facturacion-fel.sustituidas': {
      datos: { autorizaciones: string[] };
      /** `sustituta` es la «serie-número» que la reemplazó. */
      respuesta: { autorizacion: string; sustituta: string }[];
    };
    'facturacion-fel.describir_documentos': {
      datos: { recurso: string; documentoIds: string[] };
      respuesta: { documentoId: string; referencia: string }[] | null;
    };
  }
  interface OrdenesEntreModulos {
    /** Las mismas comprobaciones que `solicitar_emision`, sin encolar (un pedido que todavía no se entrega). */
    'facturacion-fel.revisar_emision': { datos: PedidoDeEmision; respuesta: void };
    'facturacion-fel.solicitar_emision': { datos: PedidoDeEmision; respuesta: { solicitudId: string } };
    /** La misma nota otra vez, por la conexión de la rechazada, que deja de contar como viva. */
    'facturacion-fel.emitir_de_nuevo': { datos: PedidoDeEmisionDeNuevo; respuesta: { solicitudId: string } };
    'facturacion-fel.solicitar_anulacion': { datos: PedidoDeAnulacion; respuesta: { solicitudId: string } };
    /** Solo si todavía no salió. */
    'facturacion-fel.cancelar': { datos: { solicitudId: string }; respuesta: void };
    /**
     * Antes de corregir o anular un documento sin factura: cancela su solicitud de emisión si todavía no salió y da por
     * atendidas las rechazadas. Si ya salió, o el rechazo todavía no se le entregó al dueño, no deja.
     */
    'facturacion-fel.cerrar_del_documento': {
      /** De emisión, si no se dice otra. */
      datos: DuenoDeSolicitud & { operacion?: 'emitir' | 'anular' };
      respuesta: { reemplazaAId: string | null };
    };
    /**
     * La que la SAT rechazó ya no necesita que otra la sustituya: se sustituyó fuera del sistema, la venta se anuló o se
     * cerró con motivo. Con esto deja de impedir cerrar la conexión y apagar el módulo.
     */
    'facturacion-fel.resolver_rechazada': {
      datos: DuenoDeSolicitud &
        (
          | { como: 'venta_anulada' | 'cierre_con_motivo' | 'nota_decidida' }
          | { como: 'sustituida_fuera'; sustituta: string }
        );
      respuesta: void;
    };
    'facturacion-fel.estado': { datos: { solicitudId: string }; respuesta: EstadoDeLaSolicitudFel };
    /** La solicitud más nueva del documento (de emisión, si no se dice otra); `null` si nunca se pidió. */
    'facturacion-fel.estado_del_documento': {
      datos: DuenoDeSolicitud & { operacion?: 'emitir' | 'anular' };
      respuesta: SolicitudDelDocumento | null;
    };
    'facturacion-fel.archivo_del_documento': {
      datos: DuenoDeSolicitud & { tipo: 'pdf' | 'xml' };
      respuesta: ArchivoDeFactura | null;
    };
  }
  interface AvisosEntreModulos {
    'facturacion-fel.solicitud_resuelta': SolicitudResuelta;
  }
}
