import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DocumentoFichaDto } from '../../dto/documento-ficha.dto.js';
import type {
  FiltroDeDocumentos,
  PaginaDeDocumentosDto,
  PaginacionDeDocumentos,
} from '../../dto/documento-listado.dto.js';
import type {
  ConsultasDeListaDeDocumentos,
  RepositorioDeDocumentosGuardados,
} from '../../puertos/puertos-de-baja-de-documentos.js';
import type { ResumenDePagos } from '../../puertos/puertos-de-pagos.js';
import { dtoDeFicha } from './dto-de-ficha.js';

interface DependenciasDeLaLista {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDeListaDeDocumentos;
  /** Cómo va el pago de lo que es de «Compras ya pagadas». */
  resumenDePagos?: ResumenDePagos;
}

/** Los documentos de la empresa, del período más reciente al más antiguo, filtrados y paginados. */
export class ListarDocumentos {
  constructor(private readonly dependencias: DependenciasDeLaLista) {}

  ejecutar(
    operador: Operador,
    filtro: FiltroDeDocumentos,
    paginacion: PaginacionDeDocumentos,
  ): Promise<PaginaDeDocumentosDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => this.conSuPago(await consultas.listar(filtro, paginacion)));
  }

  private async conSuPago(pagina: PaginaDeDocumentosDto): Promise<PaginaDeDocumentosDto> {
    const propios = pagina.elementos.filter(({ destino }) => destino === 'libro-de-compras');
    const pagos = await this.dependencias.resumenDePagos?.deDocumentos(propios.map(({ id }) => id));
    if (!pagos?.size) return pagina;
    const elementos = pagina.elementos.map((fila) => ({ ...fila, pago: pagos.get(fila.id) }));
    return { ...pagina, elementos };
  }
}

/** La ficha de un documento: encabezado, líneas, retenciones y las notas de crédito que lo rebajan. */
export class ObtenerDocumento {
  constructor(
    private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; repositorio: RepositorioDeDocumentosGuardados },
  ) {}

  /** @throws RecursoNoEncontrado si no existe o es de otra empresa. */
  ejecutar(operador: Operador, documentoId: string): Promise<DocumentoFichaDto> {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const guardado = await repositorio.buscar(documentoId, false);
      if (!guardado) throw new RecursoNoEncontrado('El documento');
      return dtoDeFicha(guardado);
    });
  }
}
