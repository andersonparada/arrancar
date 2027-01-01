import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LibroDeExcel } from '../../../../core/intercambio/aplicacion/puertos/libro-de-excel.js';
import { hojaDeComprasPagadas } from './hoja-de-compras-pagadas.js';
import type { FiltroDeCompras } from '../../puertos/puertos-de-pagos.js';
import type { ListarComprasPagadas } from './listar-compras-pagadas.js';

interface Dependencias {
  listar: ListarComprasPagadas;
  excel: Pick<LibroDeExcel, 'escribirVarias'>;
}

/** La lista de control en un Excel, con el mismo filtro de la pantalla. */
export class ExportarComprasPagadas {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(operador: Operador, filtro: FiltroDeCompras): Promise<{ nombre: string; contenido: Buffer }> {
    const lista = await this.dependencias.listar.ejecutar(operador, filtro);
    const mes = filtro.mes ? `-${filtro.mes.slice(0, 7)}` : '';
    return {
      nombre: `compras-ya-pagadas${mes}.xlsx`,
      contenido: await this.dependencias.excel.escribirVarias([hojaDeComprasPagadas(lista.filas, lista.total)]),
    };
  }
}
