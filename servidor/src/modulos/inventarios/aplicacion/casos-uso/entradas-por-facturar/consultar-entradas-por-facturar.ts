import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type {
  EntradaPorFacturarDto,
  FiltrosDeEntradasPorFacturar,
  OpcionesParaAnotar,
} from '../../dto/entrada-por-facturar.dto.js';
import { entradaSegunLaVista } from './apoyo.js';
import type { DependenciasDeEntradasPorFacturar } from './dependencias.js';

/** La lista, la ficha y lo que se escoge al anotar; la seguridad por bodega limita lo que cada quien ve. */
export class ConsultarEntradasPorFacturar {
  constructor(private readonly dependencias: DependenciasDeEntradasPorFacturar) {}

  async listar(
    operador: Operador,
    filtros: FiltrosDeEntradasPorFacturar,
    vista: VistaDelKardex,
  ): Promise<EntradaPorFacturarDto[]> {
    const { unidadDeTrabajo, consultasPorFacturar } = this.dependencias;
    const entradas = await unidadDeTrabajo.ejecutar(operador, () => consultasPorFacturar.listar(filtros));
    return entradas.map((entrada) => entradaSegunLaVista(entrada, vista));
  }

  /** @throws RecursoNoEncontrado si no existe o el usuario no ve su bodega. */
  async obtener(operador: Operador, documentoId: string, vista: VistaDelKardex): Promise<EntradaPorFacturarDto> {
    const { unidadDeTrabajo, consultasPorFacturar } = this.dependencias;
    const entrada = await unidadDeTrabajo.ejecutar(operador, () => consultasPorFacturar.obtener(documentoId));
    return entradaSegunLaVista(entrada, vista);
  }

  /** Para avisar en «Por recibir» sin armar ninguna entrada. */
  proveedoresPorLigar(operador: Operador): Promise<string[]> {
    const { unidadDeTrabajo, consultasPorFacturar } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultasPorFacturar.proveedoresConPendiente());
  }

  opciones(operador: Operador): Promise<OpcionesParaAnotar> {
    const { unidadDeTrabajo, consultasPorFacturar } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultasPorFacturar.opciones());
  }
}
