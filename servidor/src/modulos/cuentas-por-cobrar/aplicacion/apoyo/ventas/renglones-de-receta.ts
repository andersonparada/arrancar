import type { LineaPreparada } from '../../../../core/contratos/produccion.contratos.js';
import type { LineaPorDescargar } from '../../../dominio/descarga-de-venta.js';
import { SinIngrediente } from '../../../dominio/errores-de-descarga.js';
import type { OrdenesDeProduccion } from '../../puertos/puertos-de-produccion.js';
import type { PedidoDeDescarga } from './descarga-de-venta.js';

export interface LineaCorta {
  descripcion: string;
  faltantes: string[];
}

export const avisoDeLaCorta = ({ descripcion, faltantes }: LineaCorta): string =>
  `«${descripcion}» queda por descargar: falta ${faltantes.join(', ')}.`;

export type PorAnotar = Pick<PedidoDeDescarga, 'operador' | 'ventaId' | 'fecha'>;

const esDeReceta = (linea: LineaPorDescargar): boolean => linea.descarga === 'receta';

/** Los ingredientes de una línea salen con su orden y su línea: el costo de la línea es la suma de ellos. */
const deLaLinea = (linea: LineaPorDescargar, { ingredientes }: LineaPreparada): LineaPorDescargar[] =>
  ingredientes.map((ingrediente) => ({ ...linea, ...ingrediente }));

/** Cambia cada línea que se hace al momento por los renglones de sus ingredientes. */
export class RenglonesDeReceta {
  constructor(private readonly produccion: OrdenesDeProduccion) {}

  /**
   * Sin líneas de receta no le pregunta nada a Producción.
   * @throws SinIngrediente si falta algo y la venta se bloquea; las de la orden `produccion.preparar_venta`.
   */
  async renglones(
    pedido: PedidoDeDescarga,
    bodegaId: string,
    lineas: readonly LineaPorDescargar[],
  ): Promise<{ renglones: LineaPorDescargar[]; cortas: LineaCorta[] }> {
    const deReceta = lineas.filter(esDeReceta);
    const directas = lineas.filter((linea) => !esDeReceta(linea));
    if (deReceta.length === 0) return { renglones: directas, cortas: [] };
    const preparadas = await this.preparar(pedido, bodegaId, { deReceta, directas });
    const cortas = deReceta.flatMap((linea, i) => {
      const { faltantes } = preparadas[i]!;
      return faltantes.length ? [{ descripcion: linea.descripcion, faltantes }] : [];
    });
    if (cortas.length > 0 && pedido.sinExistencia === 'bloquear') {
      throw new SinIngrediente(cortas[0]!.descripcion, cortas[0]!.faltantes);
    }
    const hechas = deReceta.flatMap((linea, i) => deLaLinea(linea, preparadas[i]!));
    return { renglones: [...directas, ...hechas], cortas };
  }

  /** Un pedido guarda lo elegido al anotarlo, para entregarlo así. */
  async anotar({ operador, ventaId, fecha }: PorAnotar, lineas: readonly LineaPorDescargar[]): Promise<void> {
    const deReceta = lineas.filter(esDeReceta);
    if (deReceta.length === 0) return;
    const pedidas = deReceta.map((linea) => ({
      ...{ lineaId: linea.lineaId!, articuloId: linea.articuloId!, nombre: linea.descripcion },
      ...{ cantidad: linea.cantidad, elecciones: linea.elecciones ?? [] },
    }));
    await this.produccion.anotarElecciones(operador, { ventaId, fecha, lineas: pedidas }, deReceta[0]!.descripcion);
  }

  private preparar(
    { operador, ventaId, fecha }: PedidoDeDescarga,
    bodegaId: string,
    { deReceta, directas }: { deReceta: LineaPorDescargar[]; directas: LineaPorDescargar[] },
  ): Promise<LineaPreparada[]> {
    const lineas = deReceta.map((linea) => ({
      lineaId: linea.lineaId!,
      articuloId: linea.articuloId!,
      nombre: linea.descripcion,
      cantidad: linea.cantidad,
      elecciones: linea.elecciones,
    }));
    const yaTomado = directas.map((linea) => ({
      articuloId: linea.articuloId!,
      loteId: linea.loteId,
      cantidad: linea.cantidad,
    }));
    const datos = { ventaId, fecha, bodegaId, lineas, yaTomado };
    return this.produccion.preparar(operador, datos, deReceta[0]!.descripcion);
  }
}
