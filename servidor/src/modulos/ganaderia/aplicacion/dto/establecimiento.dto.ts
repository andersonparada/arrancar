import type { TenenciaDeEstablecimiento } from '../../dominio/establecimiento.js';
import type { Especie } from '../../dominio/especies.js';

/** Establecimiento tal como lo ve el usuario en pantalla. */
export interface EstablecimientoDto {
  id: string;
  localidadId: string;
  /** El nombre de la localidad (solo lectura; en Excel se escribe en su columna). */
  localidadNombre: string;
  cue: string | null;
  inscritoEnMaga: boolean;
  fechaDeInscripcion: string | null;
  georreferenciadoAnteSat: boolean;
  tenencia: TenenciaDeEstablecimiento;
  titularId: string | null;
  titular: string | null;
  especies: Especie[];
  observaciones: string | null;
}

/** Lo que se recibe para registrar o cambiar un establecimiento, ya validado en su forma. */
export type SolicitudDeEstablecimiento = Omit<EstablecimientoDto, 'id' | 'localidadNombre'>;
