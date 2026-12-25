/** Una falta o un permiso anotado en El día que la oficina todavía no ha registrado como ausencia. */
export interface FaltaPorClasificar {
  asistenciaId: string;
  diaId: string;
  trabajadorId: string;
  nombre: string;
  codigo: string;
  fecha: string;
  cuadrilla: string;
  situacion: 'falto' | 'permiso';
}

export interface FiltroDeFaltas {
  desde?: string;
  hasta?: string;
  grupoDePagoId?: string;
}
