import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { FiltroDeCompras, ListaDeComprasPagadas, CompraPagadaDto } from '../../puertos/puertos-de-pagos.js';

export interface ComprasPagadasDto {
  filas: CompraPagadaDto[];
  total: string;
}

/** La lista de control de «Compras ya pagadas», con su total. */
export class ListarComprasPagadas {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consulta: ListaDeComprasPagadas }) {}

  ejecutar(operador: Operador, filtro: FiltroDeCompras): Promise<ComprasPagadasDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const filas = await this.dependencias.consulta.listar(filtro);
      return { filas, total: deCentavos(filas.reduce((suma, fila) => suma + aCentavos(fila.total), 0)) };
    });
  }
}
