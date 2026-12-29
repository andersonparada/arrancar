export const ESTADOS_DE_SOLICITUD = [
  'pendiente',
  'enviando',
  'incierta',
  'recibida',
  'en_revision',
  'certificada',
  'rechazada',
  'cancelada',
] as const;
export type EstadoDeSolicitud = (typeof ESTADOS_DE_SOLICITUD)[number];

export const MOTIVOS_DE_REVISION = ['sin_respuesta', 'no_coincide', 'ilegible'] as const;
export type MotivoDeRevision = (typeof MOTIVOS_DE_REVISION)[number];

export type OperacionDeSolicitud = 'emitir' | 'anular';
export type ClaseDeSolicitud = 'documento' | 'prueba';
