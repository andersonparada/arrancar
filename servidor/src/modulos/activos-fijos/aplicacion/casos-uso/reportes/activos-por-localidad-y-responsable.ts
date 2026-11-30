import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ActivosPorUbicacionDto, FilaDeUbicacionDto } from '../../dto/reportes.dto.js';
import type { FilaDeActivoParaReporte } from '../../puertos/consultas-de-reportes.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

export interface FiltroPorUbicacion {
  localidadId?: string;
  departamentoId?: string;
  /** Parte del nombre del responsable. */
  responsable?: string;
}

const textoDe = (texto: string | null): string => texto ?? '';

function filaDeUbicacion(activo: FilaDeActivoParaReporte): FilaDeUbicacionDto {
  return {
    ...{ activoId: activo.id, codigo: activo.codigo, descripcion: activo.descripcion, claseNombre: activo.claseNombre },
    ...{ tipoDeRegistro: activo.tipoDeRegistro, cantidad: activo.cantidad, enBodega: activo.enBodega },
    ...{ numeroDeSerie: activo.numeroDeSerie, placa: activo.placa, responsable: activo.responsable },
    localidadNombre: activo.localidadNombre,
    departamentoNombre: activo.departamentoNombre,
  };
}

/** Ordena por localidad, departamento, responsable y código: la lista que se imprime para recorrer y firmar. */
function porUbicacion(a: FilaDeUbicacionDto, b: FilaDeUbicacionDto): number {
  return (
    textoDe(a.localidadNombre).localeCompare(textoDe(b.localidadNombre), 'es') ||
    textoDe(a.departamentoNombre).localeCompare(textoDe(b.departamentoNombre), 'es') ||
    textoDe(a.responsable).localeCompare(textoDe(b.responsable), 'es') ||
    a.codigo.localeCompare(b.codigo)
  );
}

/** «Activos por localidad y responsable» (§13): todos los bienes de la empresa, con su ubicación y quién los tiene. */
export class ActivosPorLocalidadYResponsable {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /** Muestra el estado de hoy; los dados de baja no aparecen. */
  ejecutar(operador: Operador, filtro: FiltroPorUbicacion): Promise<ActivosPorUbicacionDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const activos = await consultas.activos({ ...filtro, corte: null });
      return {
        filas: activos.map(filaDeUbicacion).sort(porUbicacion),
        totalDeUnidades: activos.reduce((suma, activo) => suma + activo.cantidad, 0),
      };
    });
  }
}
