import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { cifrasDeLibros } from '../../../dominio/reportes/cifras-de-libros.js';
import { mesesEnBodega, pasaDelAviso } from '../../../dominio/reportes/meses-en-bodega.js';
import type { EnBodegaODesasignadosDto, FilaDeBodegaDto } from '../../dto/reportes-de-bienes-de-uso.dto.js';
import type { FilaDeActivoParaReporte } from '../../puertos/consultas-de-reportes.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

export interface FiltroDeBodega {
  claseId?: string;
  localidadId?: string;
  /** Solo los bienes con más de estos meses sin asignar. */
  mesesMinimos?: number;
}

/** Nadie lo tiene a su cargo: está en la bodega de activos o no tiene responsable. */
const sinAsignar = (activo: FilaDeActivoParaReporte): boolean =>
  activo.enBodega || (!activo.responsable && !activo.responsableUsuarioId);

/** Desde cuándo está sin asignar: la bodega cuenta desde su último traslado a ella; lo demás, desde el último traslado. */
const desdeCuando = (activo: FilaDeActivoParaReporte): string =>
  activo.enBodega
    ? activo.enBodegaDesde
    : (activo.ultimoTraslado ?? activo.fechaDeInicioDeUso ?? activo.fechaDeAdquisicion);

function filaDeBodega(activo: FilaDeActivoParaReporte, hoy: string, mesesDeAviso: number): FilaDeBodegaDto {
  const desde = desdeCuando(activo);
  const meses = mesesEnBodega(desde, hoy);
  return {
    ...{ activoId: activo.id, codigo: activo.codigo, descripcion: activo.descripcion, claseNombre: activo.claseNombre },
    ...{ tipoDeRegistro: activo.tipoDeRegistro, cantidad: activo.cantidad, enBodega: activo.enBodega },
    ...{ localidadNombre: activo.localidadNombre, responsable: activo.responsable, ocioso: activo.ocioso },
    ...{ desde, mesesEnBodega: meses, pasaDelAviso: pasaDelAviso(meses, mesesDeAviso) },
    valorEnLibros: deCentavos(cifrasDeLibros(activo).valorEnLibrosCentavos),
  };
}

/** «En bodega o sin asignar» (AFI, §13; NIIF sección 27): los bienes en uso que nadie tiene a su cargo, con sus meses. */
export class EnBodegaOSinAsignar {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /** Los que pasan de `activos-fijos.bodega.meses_de_aviso` salen marcados; los que más llevan, primero. */
  ejecutar(operador: Operador, filtro: FiltroDeBodega): Promise<EnBodegaODesasignadosDto> {
    const { unidadDeTrabajo, consultas, reloj, mesesDeBodega } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { mesesMinimos = 0, ...criterios } = filtro;
      const hoy = await reloj.hoy(operador);
      const mesesDeAviso = await mesesDeBodega.paraEmpresa(operador);
      const activos = await consultas.activos({ ...criterios, estado: 'en_uso', corte: null });
      const filas = activos.filter(sinAsignar).map((activo) => filaDeBodega(activo, hoy, mesesDeAviso));
      return {
        mesesDeAviso,
        filas: filas
          .filter((fila) => fila.mesesEnBodega >= mesesMinimos)
          .sort((a, b) => b.mesesEnBodega - a.mesesEnBodega),
      };
    });
  }
}
