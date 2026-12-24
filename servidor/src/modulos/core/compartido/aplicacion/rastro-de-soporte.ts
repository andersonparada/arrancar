/**
 * Lo que queda en la bitácora de una petición de soporte: nunca el cuerpo ni los parámetros de la consulta, salvo el
 * indicador de ensayo de una importación.
 */
export interface PeticionDeSoporte {
  usuarioId: string;
  empresaId: string | null;
  direccionIp: string | null;
  metodo: string;
  /** La ruta como se declaró, con sus `:id`. */
  ruta: string;
  permisos: string[];
  /** Los parámetros de la ruta: a qué registro apuntaba. */
  ids: unknown;
  /** En una importación, si fue solo la revisión (`?ensayo=true`) o la que guarda. */
  ensayo?: boolean;
}

export interface ResultadoDeIntento {
  intentoId: string;
  estado: number;
}

/** El rastro de lo que soporte escribe o intenta escribir (SOP-1b). La bitácora solo se agrega. */
export interface RastroDeSoporte {
  /** Se anota antes de ejecutar; si no se puede, no se ejecuta. @returns el id del intento. */
  intento(peticion: PeticionDeSoporte): Promise<string>;
  /** Un intento sin resultado significa que el proceso se cortó. */
  resultado(peticion: PeticionDeSoporte, resultado: ResultadoDeIntento): Promise<void>;
  /** Lo que la regla de soporte negó: una sola entrada. */
  rechazo(peticion: PeticionDeSoporte): Promise<void>;
}
