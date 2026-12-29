/** Aceptación o rechazo de la SAT de lo ya certificado (FEL-C13): lo que Factura electrónica pregunta y avisa. */
import './mediador.contratos.js';

/** Cómo tiene la bandeja de la SAT un documento, por su autorización. */
export interface DteVistoPorLaSat {
  autorizacion: string;
  serie: string;
  numero: string;
  estado: 'vigente' | 'anulado';
}

export interface AceptacionResuelta {
  /** `<modulo>.<plural>` del dueño del documento. */
  recurso: string;
  documentoId: string;
  solicitudId: string;
  aceptacion: 'aceptada' | 'rechazada';
}

declare module './mediador.contratos.js' {
  interface PreguntasEntreModulos {
    /** Las que la bandeja de la SAT ya tiene; responde quien la guarda. */
    'facturacion-fel.dte_vistos_por_la_sat': {
      datos: { autorizaciones: string[] };
      respuesta: DteVistoPorLaSat[] | null;
    };
  }
  interface AvisosEntreModulos {
    'facturacion-fel.aceptacion_resuelta': AceptacionResuelta;
  }
}
