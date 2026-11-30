import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { dtoDeFila, type PaginaDeDocumentosPorCobrarDto } from '../../dto/documento-por-cobrar.dto.js';
import type { FiltroDeDocumentos, PaginacionDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { DependenciasDeConsultas } from './dependencias-de-documentos.js';

/** Los documentos de la empresa, del más reciente al más antiguo, filtrados y paginados, con su saldo. */
export class ListarDocumentos {
  constructor(private readonly dependencias: DependenciasDeConsultas) {}

  ejecutar(
    operador: Operador,
    filtro: FiltroDeDocumentos,
    paginacion: PaginacionDeDocumentos,
  ): Promise<PaginaDeDocumentosPorCobrarDto> {
    const { unidadDeTrabajo, consultas, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const hoy = await reloj.hoy(operador);
      const { filas, total } = await consultas.listar(filtro, paginacion, hoy);
      return { elementos: filas.map((fila) => dtoDeFila(fila, hoy)), total, ...paginacion };
    });
  }
}
