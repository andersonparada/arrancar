import type { RepeticionDeAsueto } from '../../dominio/asueto-de-empresa.js';

/** Asueto de la empresa tal como lo ve el usuario en pantalla. */
export interface AsuetoDeEmpresaDto {
  id: string;
  /** `null`: rige en todas las localidades. */
  localidadId: string | null;
  localidadNombre: string | null;
  nombre: string;
  repeticion: RepeticionDeAsueto;
  mes: number | null;
  dia: number | null;
  fecha: string | null;
  medioDia: boolean;
  activo: boolean;
}

/** Lo que responde un cambio: el asueto y los avisos para quien lo cambió (vacíos si no hay nada que advertir). */
export type AsuetoDeEmpresaActualizadoDto = AsuetoDeEmpresaDto & { avisos: string[] };

/** Lo que se recibe para registrar o cambiar un asueto de la empresa, ya validado en su forma. */
export type SolicitudDeAsuetoDeEmpresa = Omit<AsuetoDeEmpresaDto, 'id' | 'localidadNombre'>;
