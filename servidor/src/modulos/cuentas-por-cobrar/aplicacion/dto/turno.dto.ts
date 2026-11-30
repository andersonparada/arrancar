/** Turno tal como lo ve el usuario; el dinero viaja como texto. */
export interface TurnoDto {
  id: string;
  cajaId: string;
  cajaNombre: string;
  numero: number;
  anioDeNumero: number;
  responsableId: string;
  /** Nombre de usuario de quien responde por el arqueo. */
  responsable: string;
  abiertoEn: string;
  cerradoEn: string | null;
  fechaDeOperacion: string;
  fondoInicial: string;
  estado: 'abierto' | 'cerrado';
}

/** Lo que se recibe para abrir un turno, ya validado en su forma. */
export interface SolicitudDeTurno {
  cajaId: string;
  fondoInicial: string;
  /** Nulo: responde quien abre. Si es otra persona, ella debe haber aceptado (`autorizacionId`). */
  responsableId: string | null;
  /** La aceptación de `responsableId` (`aceptar_turno`, §4.8); solo cuando responde otra persona. */
  autorizacionId: string | null;
}

/** Filtros al listar turnos. */
export interface FiltroDeTurnos {
  cajaId: string | null;
  estado: 'abierto' | 'cerrado' | null;
}
