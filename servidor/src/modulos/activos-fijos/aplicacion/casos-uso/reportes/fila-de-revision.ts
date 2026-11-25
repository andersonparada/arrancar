import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { mesesEntre, periodoDe } from '../../../dominio/depreciacion/meses.js';
import { cifrasDeLibros } from '../../../dominio/reportes/cifras-de-libros.js';
import type { FilaDeRevisionDto } from '../../dto/reportes.dto.js';
import type { FilaDeActivoParaReporte } from '../../puertos/consultas-de-reportes.js';

export interface FiltroDeRevision {
  /** El mes de corte (`aaaa-mm-01`); sin él, el último mes cerrado. */
  corte?: string;
}

/** Una fila de los reportes de revisión: la antigüedad se cuenta en meses desde `desde` hasta el mes de corte. */
export function filaDeRevision(activo: FilaDeActivoParaReporte, desde: string, corte: string): FilaDeRevisionDto {
  return {
    ...{ activoId: activo.id, codigo: activo.codigo, descripcion: activo.descripcion, claseNombre: activo.claseNombre },
    ...{ fechaDeAdquisicion: activo.fechaDeAdquisicion, fechaDeInicioDeUso: activo.fechaDeInicioDeUso },
    costo: deCentavos(activo.costoCentavos),
    valorEnLibros: deCentavos(cifrasDeLibros(activo).valorEnLibrosCentavos),
    mesesDeAntiguedad: Math.max(0, mesesEntre(periodoDe(desde), corte)),
  };
}
