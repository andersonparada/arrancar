import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PaginaDeDteEmitidosDto } from '../../dto/dte-emitido.dto.js';
import type {
  ConsultasDeLaBandeja,
  FiltroDeLaBandeja,
  PaginacionDeLaBandeja,
} from '../../puertos/puertos-de-la-bandeja.js';
import { dtoDeDteEmitido } from './dto-de-dte-emitido.js';
import { ProponedorDeDte } from './proponedor-de-dte.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultasDeLaBandeja: ConsultasDeLaBandeja;
}

/**
 * La bandeja de DTE emitidos de la empresa, de la emisión más reciente a la más antigua, filtrada y paginada. Cada fila
 * pendiente trae su propuesta (cliente, concepto, clase fiscal y localidad) calculada al mostrarla.
 */
export class ListarDteEmitidos {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(
    operador: Operador,
    filtro: FiltroDeLaBandeja,
    paginacion: PaginacionDeLaBandeja,
  ): Promise<PaginaDeDteEmitidosDto> {
    const { unidadDeTrabajo, consultasDeLaBandeja } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { filas, total } = await consultasDeLaBandeja.listar(filtro, paginacion);
      const proponedor = new ProponedorDeDte(consultasDeLaBandeja);
      const elementos = [];
      for (const fila of filas) {
        const propuesta = fila.estado === 'pendiente' ? await proponedor.proponer(fila) : null;
        elementos.push(dtoDeDteEmitido(fila, propuesta));
      }
      return { elementos, total, ...paginacion };
    });
  }
}
