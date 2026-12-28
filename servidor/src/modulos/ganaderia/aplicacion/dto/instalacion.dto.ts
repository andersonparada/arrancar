import type { TipoDeInstalacion } from '../../dominio/instalacion.js';

/** Instalación tal como la ve la pantalla. */
export interface InstalacionDto {
  id: string;
  localidadId: string;
  localidadNombre: string;
  nombre: string;
  tipo: TipoDeInstalacion;
  capacidad: number | null;
  activo: boolean;
  /** Las cabezas de los lotes abiertos que están hoy en ella. */
  cabezas: number;
}

/** Lo que se recibe para registrar o cambiar una instalación, ya validado en su forma. */
export type SolicitudDeInstalacion = Omit<InstalacionDto, 'id' | 'localidadNombre' | 'cabezas'>;
