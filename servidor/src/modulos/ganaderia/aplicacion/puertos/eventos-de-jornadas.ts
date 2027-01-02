import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Un evento capturado dentro de una jornada, tal como lo ve su pantalla (para dejarlo en la auditoría). */
export interface EventoDeJornada {
  id: string;
  dto: unknown;
}

/**
 * Una clase de evento que se captura en una jornada (pesajes, aplicaciones, servicios…). Cada paso que crea una clase
 * (GAN-5 en adelante) suma su fuente: así eliminar una jornada sabe qué contiene sin conocer sus tablas.
 */
export interface FuenteDeEventosDeJornada {
  /** `<modulo>.<recurso>` bajo el que se audita cada evento eliminado, como `ganaderia.pesajes`. */
  readonly recurso: string;
  /** El permiso de eliminar esa clase de evento: quien elimina la jornada lo necesita si la jornada la contiene. */
  readonly permiso: string;
  eventos(jornadaId: string): Promise<EventoDeJornada[]>;
  eliminar(jornadaId: string): Promise<void>;
}

/** Si el operador tiene un permiso (con un rol de acceso total, con un rol que lo trae o asignado directo). */
export interface PermisosDelOperador {
  tiene(operador: Operador, permiso: string): Promise<boolean>;
}

/** Para preguntar por varios permisos leyéndolos una sola vez. */
export interface PermisosDelOperadorEnGrupo extends PermisosDelOperador {
  /** De los permisos pedidos, los que el operador tiene. */
  cuales(operador: Operador, permisos: readonly string[]): Promise<ReadonlySet<string>>;
}
