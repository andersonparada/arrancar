import type { ConciliacionResumenDto, EstadoDeConciliacionDto } from '../../aplicacion/dto/conciliacion.dto.js';

/** Una conciliación en la lista de la cuenta. */
export function aResumen(fila: {
  id: string;
  anio: number;
  mes: number;
  estado: string;
  elaboradaEn: Date | null;
  autorizadaEn: Date | null;
  tieneEstadoDeCuenta: boolean;
  hasta: string;
  corteId: string | null;
}): ConciliacionResumenDto {
  return {
    id: fila.id,
    anio: fila.anio,
    mes: fila.mes,
    estado: fila.estado as EstadoDeConciliacionDto,
    elaboradaEn: fila.elaboradaEn ? fila.elaboradaEn.toISOString() : null,
    autorizadaEn: fila.autorizadaEn ? fila.autorizadaEn.toISOString() : null,
    tieneEstadoDeCuenta: fila.tieneEstadoDeCuenta,
    hasta: fila.hasta,
    corteId: fila.corteId,
  };
}
