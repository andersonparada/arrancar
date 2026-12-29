import type { ClaseDeSolicitud, EstadoDeSolicitud, MotivoDeRevision, OperacionDeSolicitud } from './estados.js';

/** Una solicitud de certificación o de anulación. Su id es la referencia que viaja al certificador. */
export interface Solicitud {
  id: string;
  conexionId: string;
  operacion: OperacionDeSolicitud;
  clase: ClaseDeSolicitud;
  recursoDueno: string | null;
  documentoDuenoId: string | null;
  tipoDte: string;
  huellaDelDocumento: string;
  estado: EstadoDeSolicitud;
  motivoDeRevision: MotivoDeRevision | null;
  camposConDiferencias: string[] | null;
  intentos: number;
  enviadaEn: Date | null;
  reenvioAutorizadoPor: string | null;
  autorizacion: string | null;
  serie: string | null;
  numero: string | null;
  certificadoEn: Date | null;
  anuladoEn: Date | null;
  nitDelCertificador: string | null;
  nombreDelCertificador: string | null;
  xmlArchivoId: string | null;
  captura: 'automatica' | 'manual';
  codigoDeRechazo: string | null;
  motivoDeRechazo: string | null;
  aceptacion: string | null;
  entregadaAlDuenoEn: Date | null;
  solicitudAnuladaId: string | null;
  solicitadaPor: string;
  /** Por qué se pidió registrarla en su mes ya declarado. */
  mesDeclaradoMotivo: string | null;
}

/** Bajo qué recurso se archivan su XML y su PDF: solo el módulo dueño los sirve. */
export const recursoDeSusArchivos = ({ recursoDueno }: Pick<Solicitud, 'recursoDueno'>) =>
  recursoDueno ?? 'facturacion-fel.solicitudes';
