import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import type { LineaPreparada } from '../../../../core/contratos/produccion.contratos.js';
import { aCantidad } from '../../../dominio/decimales.js';
import type { RenglonDePreparacion } from '../../../dominio/preparacion.js';
import type { DependenciasDePreparar } from './dependencias-de-preparar.js';

interface Linea {
  lineaId: string;
  renglones: RenglonDePreparacion[];
}

interface Pedido {
  datos: OrdenesEntreModulos['produccion.preparar_venta']['datos'];
  lineas: Linea[];
}

type Propuesta = OrdenesEntreModulos['inventarios.proponer_lotes']['respuesta']['renglones'];

const faltantesDe = (renglones: RenglonDePreparacion[], propuestos: Propuesta): string[] =>
  renglones.filter((_, indice) => aCantidad(propuestos[indice]!.faltante) > 0n).map((renglon) => renglon.nombre);

const preparada = ({ lineaId }: Linea, propuestos: Propuesta): LineaPreparada => ({
  lineaId,
  ingredientes: propuestos.flatMap(({ articuloId, lotes }) => lotes.map((lote) => ({ articuloId, ...lote }))),
  faltantes: [],
});

/**
 * De qué lote sale cada ingrediente de toda la venta. La línea a la que le falta algo no toma nada y lo de las demás se
 * propone de nuevo sin ella.
 */
export async function proponerParaLaVenta(
  inventario: DependenciasDePreparar['inventario'],
  operador: Operador,
  { datos: { bodegaId, fecha, yaTomado }, lineas }: Pedido,
): Promise<LineaPreparada[]> {
  const cortas = new Map<string, LineaPreparada>();
  let porProbar = lineas;
  for (;;) {
    const renglones = porProbar.flatMap((linea) => linea.renglones);
    const propuestos = renglones.length
      ? await inventario.proponerLotes(operador, { bodegaId, fecha, renglones, yaTomado })
      : [];
    let desde = 0;
    const deCada = porProbar.map((linea) => propuestos.slice(desde, (desde += linea.renglones.length)));
    const corta = porProbar.findIndex((linea, i) => faltantesDe(linea.renglones, deCada[i]!).length > 0);
    if (corta < 0) {
      const completas = new Map(porProbar.map((linea, i) => [linea.lineaId, preparada(linea, deCada[i]!)]));
      return lineas.map((linea) => completas.get(linea.lineaId) ?? cortas.get(linea.lineaId)!);
    }
    const { lineaId, renglones: suyos } = porProbar[corta]!;
    cortas.set(lineaId, { lineaId, ingredientes: [], faltantes: faltantesDe(suyos, deCada[corta]!) });
    porProbar = porProbar.filter((linea) => linea.lineaId !== lineaId);
  }
}
