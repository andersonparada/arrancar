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
  /** La solicitud rechazada o cancelada que esta sustituye. */
  reemplazaAId?: string | null;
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
  }
  interface OrdenesEntreModulos {
    /** Las mismas comprobaciones que `solicitar_emision`, sin encolar (un pedido que todavía no se entrega). */
    'facturacion-fel.revisar_emision': { datos: PedidoDeEmision; respuesta: void };
    'facturacion-fel.solicitar_emision': { datos: PedidoDeEmision; respuesta: { solicitudId: string } };
    'facturacion-fel.solicitar_anulacion': { datos: PedidoDeAnulacion; respuesta: { solicitudId: string } };
    /** Solo si todavía no salió. */
    'facturacion-fel.cancelar': { datos: { solicitudId: string }; respuesta: void };
    /**
     * Antes de corregir o anular un documento sin factura: cancela su solicitud de emisión si todavía no salió y da por
     * atendidas las rechazadas. Si ya salió, o el rechazo todavía no se le entregó al dueño, no deja.
     */
    'facturacion-fel.cerrar_del_documento': { datos: DuenoDeSolicitud; respuesta: { reemplazaAId: string | null } };
    'facturacion-fel.estado': { datos: { solicitudId: string }; respuesta: EstadoDeLaSolicitudFel };
  }
  interface AvisosEntreModulos {
    'facturacion-fel.solicitud_resuelta': SolicitudResuelta;
  }
}
