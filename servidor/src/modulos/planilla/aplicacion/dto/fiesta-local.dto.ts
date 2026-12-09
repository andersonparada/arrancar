import type { RepeticionDeFiesta } from '../../dominio/fiesta-local.js';

/** Fiesta local tal como lo ve el usuario en pantalla. */
export interface FiestaLocalDto {
  id: string;
  localidadId: string;
  localidadNombre: string;
  nombre: string;
  repeticion: RepeticionDeFiesta;
  mes: number | null;
  dia: number | null;
  fecha: string | null;
  medioDia: boolean;
  activo: boolean;
}

/** Lo que se recibe para registrar o cambiar una fiesta local, ya validado en su forma. */
export type SolicitudDeFiestaLocal = Omit<FiestaLocalDto, 'id' | 'localidadNombre'>;
