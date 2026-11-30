import type { SolicitudDeUso, UsoDto } from './dto/uso.dto.js';

/** Un uso tal como se mostraría en el Excel (los usos solo se importan: no hay exportación). */
export type FilaDeUsoEnExcel = UsoDto & { parcelaCodigo: string };

/** Una fila importada: el período de uso de la parcela que tiene ese código. */
export interface SolicitudDeUsoEnExcel extends SolicitudDeUso {
  parcelaCodigo: string;
}
