export interface AnulacionResueltaAMano {
  /** El nombre del evento de la anulación. */
  nombre: string;
  fecha: string;
}

/** Lo que el contador marcó como resuelto de algo que la apertura ya traía: al armar otra vez puede quedar repetido. */
export interface AnulacionesResueltas {
  listar(): Promise<AnulacionResueltaAMano[]>;
}
