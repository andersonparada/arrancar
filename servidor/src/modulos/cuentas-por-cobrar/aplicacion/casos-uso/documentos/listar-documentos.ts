import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { dtoDeFila, type PaginaDeDocumentosPorCobrarDto } from '../../dto/documento-por-cobrar.dto.js';
import type { FiltroDeDocumentos, PaginacionDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { DependenciasDeConsultas } from '../../apoyo/documentos/dependencias-de-documentos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

/** Los documentos de la empresa, del más reciente al más antiguo, filtrados y paginados, con su saldo. */
export class ListarDocumentos extends CasoDeUsoConFuncion<
  { filtro: FiltroDeDocumentos; paginacion: PaginacionDeDocumentos },
  PaginaDeDocumentosPorCobrarDto
> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeConsultas) {
    super(dependencias.guardia);
  }

  protected async correr(
    operador: Operador,
    { filtro, paginacion }: { filtro: FiltroDeDocumentos; paginacion: PaginacionDeDocumentos },
  ): Promise<PaginaDeDocumentosPorCobrarDto> {
    const { consultas, reloj } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    const { filas, total } = await consultas.listar(filtro, paginacion, hoy);
    return { elementos: filas.map((fila) => dtoDeFila(fila, hoy)), total, ...paginacion };
  }
}
