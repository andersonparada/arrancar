/** Las faltas y permisos anotados en El día que la oficina todavía no ha clasificado con una ausencia (§9.4). */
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
  desde?: string | undefined;
  hasta?: string | undefined;
  grupoDePagoId?: string | undefined;
}

export interface ConsultasDeFaltas {
  /** Las que el usuario ve por localidad y grupo, de la más antigua a la más nueva. */
  porClasificar(filtro: FiltroDeFaltas): Promise<FaltaPorClasificar[]>;
}
