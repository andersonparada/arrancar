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
  codigoDeErrorDeEntrega: string | null;
  solicitadaPorId: string;
  esDePractica: boolean;
  conexionDetenida: boolean;
  /** Lo que dijo la SAT de la certificada; nulo mientras no está certificada. */
  aceptacion?: string | null;
  anulada?: boolean;
  /** Ya se pidió la factura que la reemplaza. */
  sustituida?: boolean;
  /** Su dueño ya la registró. */
  entregada?: boolean;
  /** Hay una constancia que trajo una persona al confirmar la anulación. */
  tieneConstancia?: boolean;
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
  /** No va a salir sola: primero hay que reanudar la conexión. */
  esperaReanudar: boolean;
  /** Desde cuándo se puede decir «no salió»; `null` si no corresponde. */
  reenviarDesde: Date | null;
  subirXml: boolean;
  /** «Sí se anuló», con la constancia, lo que quedó sin respuesta. */
  confirmarAnulacion: boolean;
  verConstancia: boolean;
  /** «La SAT la aceptó» o «La SAT la rechazó», con lo que la persona vio en la Agencia Virtual. */
  marcarAceptacion: boolean;
  /** Certificada que no se pudo registrar porque su mes ya se declaró. */
  registrarEnSuMes: boolean;
  /** `null` si no hay nada que resolver. */
  resolver: QuienPuedeResolver | null;
}

function quienResuelve(fila: SituacionEnLaBandeja, quien: QuienMira): QuienPuedeResolver {
  if (quien.esSuperacceso && !fila.esDePractica) return 'no_es_soporte';
  if (quien.usuarioId !== fila.solicitadaPorId) return 'usted';
  const hayOtra = quien.conPermisoDeResolver.some((persona) => persona !== quien.usuarioId);
  return hayOtra ? 'otra_persona' : 'usted_con_motivo';
}

/** Con la conexión detenida el motor no toma lo pendiente ni lo incierto; lo ya certificado sí se lee y se entrega. */
export const esperaReanudar = ({ conexionDetenida, estado }: SituacionEnLaBandeja): boolean =>
  conexionDetenida && (estado === 'pendiente' || estado === 'incierta');

/** Espera algo del motor: enviarse, consultarse, leerse o entregarse a su dueño. */
const esperaAlgo = ({ estado, clase, errorDeEntrega }: SituacionEnLaBandeja) =>
  estado === 'pendiente' ||
  estado === 'incierta' ||
  estado === 'recibida' ||
  (clase === 'documento' && errorDeEntrega !== null);

/** El código con que el libro rechaza registrar en un mes declarado. */
export const CODIGO_DE_PERIODO_DECLARADO = 'periodo_declarado';

const faltaPorElMes = ({ estado, codigoDeErrorDeEntrega }: SituacionEnLaBandeja) =>
  estado === 'certificada' && codigoDeErrorDeEntrega === CODIGO_DE_PERIODO_DECLARADO;

/** Con qué se contesta lo que está en revisión y lo que queda de la respuesta. */
const respuestasPosibles = ({ estado, operacion, tieneConstancia = false }: SituacionEnLaBandeja) => ({
  subirXml: estado === 'en_revision' && operacion === 'emitir',
  confirmarAnulacion: estado === 'en_revision' && operacion === 'anular',
  verConstancia: tieneConstancia,
});

const esperaALaSat = (fila: SituacionEnLaBandeja, { esSuperacceso }: QuienMira) =>
  (!esSuperacceso || fila.esDePractica) &&
  fila.clase === 'documento' &&
  fila.operacion === 'emitir' &&
  fila.estado === 'certificada' &&
  fila.aceptacion === 'sin_confirmar' &&
  !fila.anulada &&
  !!fila.entregada;

/** Lo que el servidor deja hacer con una fila: la pantalla no adivina las reglas. */
export function loQueSePuede(fila: SituacionEnLaBandeja, quien: QuienMira): LoQueSePuede {
  const enRevision = fila.estado === 'en_revision';
  const sinRespuesta = enRevision && fila.motivoDeRevision === 'sin_respuesta';
  return {
    reintentar: esperaAlgo(fila) && !esperaReanudar(fila),
    esperaReanudar: esperaReanudar(fila),
    reenviarDesde: sinRespuesta ? puedeReenviarseDesde(fila.enviadaEn, quien.margenEnMinutos) : null,
    ...respuestasPosibles(fila),
    marcarAceptacion: esperaALaSat(fila, quien),
    registrarEnSuMes: faltaPorElMes(fila) && (!quien.esSuperacceso || fila.esDePractica),
    resolver: enRevision ? quienResuelve(fila, quien) : null,
  };
}
