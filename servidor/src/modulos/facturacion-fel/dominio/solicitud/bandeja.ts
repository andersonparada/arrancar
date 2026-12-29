import { puedeReenviarseDesde } from './plazos.js';
import type { EstadoDeSolicitud, MotivoDeRevision, OperacionDeSolicitud } from './estados.js';

/** Quién puede decir «sí salió» o «no salió» de lo que quedó en revisión, visto por quien mira (§7.3). */
export type QuienPuedeResolver = 'usted' | 'usted_con_motivo' | 'otra_persona' | 'no_es_soporte';

export interface SituacionEnLaBandeja {
  clase: 'documento' | 'prueba';
  operacion: OperacionDeSolicitud;
  estado: EstadoDeSolicitud;
  motivoDeRevision: MotivoDeRevision | null;
  enviadaEn: Date | null;
  errorDeEntrega: string | null;
  solicitadaPorId: string;
  esDePractica: boolean;
}

export interface QuienMira {
  usuarioId: string;
  esSuperacceso: boolean;
  /** Usuarios activos de la empresa, sin soporte, con el permiso de resolver. */
  conPermisoDeResolver: readonly string[];
  margenEnMinutos: number;
}

export interface LoQueSePuede {
  reintentar: boolean;
  /** Desde cuándo se puede decir «no salió»; `null` si no corresponde. */
  reenviarDesde: Date | null;
  subirXml: boolean;
  /** `null` si no hay nada que resolver. */
  resolver: QuienPuedeResolver | null;
}

function quienResuelve(fila: SituacionEnLaBandeja, quien: QuienMira): QuienPuedeResolver {
  if (quien.esSuperacceso && !fila.esDePractica) return 'no_es_soporte';
  if (quien.usuarioId !== fila.solicitadaPorId) return 'usted';
  const hayOtra = quien.conPermisoDeResolver.some((persona) => persona !== quien.usuarioId);
  return hayOtra ? 'otra_persona' : 'usted_con_motivo';
}

/** Espera algo del motor: enviarse, consultarse, leerse o entregarse a su dueño. */
const esperaAlgo = ({ estado, clase, errorDeEntrega }: SituacionEnLaBandeja) =>
  estado === 'pendiente' ||
  estado === 'incierta' ||
  estado === 'recibida' ||
  (clase === 'documento' && errorDeEntrega !== null);

/** Lo que el servidor deja hacer con una fila: la pantalla no adivina las reglas. */
export function loQueSePuede(fila: SituacionEnLaBandeja, quien: QuienMira): LoQueSePuede {
  const enRevision = fila.estado === 'en_revision';
  const sinRespuesta = enRevision && fila.motivoDeRevision === 'sin_respuesta';
  return {
    reintentar: esperaAlgo(fila),
    reenviarDesde: sinRespuesta ? puedeReenviarseDesde(fila.enviadaEn, quien.margenEnMinutos) : null,
    subirXml: enRevision && fila.operacion === 'emitir',
    resolver: enRevision ? quienResuelve(fila, quien) : null,
  };
}
