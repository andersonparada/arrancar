import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { cifrasDeLibros } from '../../../dominio/reportes/cifras-de-libros.js';
import { agruparExistencias, type GrupoDeExistencias } from '../../../dominio/reportes/existencias.js';
import type { TipoDeRegistro } from '../../../dominio/tipos-de-activo.js';
import type { ExistenciasDeBienesDeUsoDto, GrupoDeExistenciasDto } from '../../dto/reportes-de-bienes-de-uso.dto.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

export interface FiltroDeExistencias {
  claseId?: string;
  localidadId?: string;
  tipoDeRegistro?: TipoDeRegistro;
  /** Solo los grupos con unidades en la bodega de activos. */
  soloEnBodega?: boolean;
}

function grupoADto(grupo: GrupoDeExistencias): GrupoDeExistenciasDto {
  const { costoCentavos, valorEnLibrosCentavos, ...conteos } = grupo;
  return { ...conteos, costo: deCentavos(costoCentavos), valorEnLibros: deCentavos(valorEnLibrosCentavos) };
}

const sumaDe = (
  grupos: readonly GrupoDeExistencias[],
  campo: 'unidadesTotales' | 'enBodega' | 'entregadas' | 'enConstruccion',
) => grupos.reduce((suma, grupo) => suma + grupo[campo], 0);

/** «Existencias de bienes de uso» (AFI, §13): el «stock» de unidades por clase, descripción, marca y modelo. */
export class ExistenciasDeBienesDeUso {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /** Muestra el estado de hoy, con el costo y el valor en libros al último cierre. Cuenta unidades (`cantidad`), no filas. */
  ejecutar(operador: Operador, filtro: FiltroDeExistencias): Promise<ExistenciasDeBienesDeUsoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { soloEnBodega, tipoDeRegistro, ...resto } = filtro;
      const tiposDeRegistro = tipoDeRegistro ? [tipoDeRegistro] : undefined;
      const activos = await consultas.activos({
        ...resto,
        ...(tiposDeRegistro ? { tiposDeRegistro } : {}),
        corte: null,
      });
      const grupos = agruparExistencias(
        activos.map((activo) => ({ ...activo, valorEnLibrosCentavos: cifrasDeLibros(activo).valorEnLibrosCentavos })),
      ).filter((grupo) => !soloEnBodega || grupo.enBodega > 0);
      return {
        filas: grupos.map(grupoADto),
        total: {
          unidadesTotales: sumaDe(grupos, 'unidadesTotales'),
          enBodega: sumaDe(grupos, 'enBodega'),
          entregadas: sumaDe(grupos, 'entregadas'),
          enConstruccion: sumaDe(grupos, 'enConstruccion'),
        },
      };
    });
  }
}
