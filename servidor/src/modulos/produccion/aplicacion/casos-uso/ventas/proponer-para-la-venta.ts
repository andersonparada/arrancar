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

/** A la línea a la que le falta algo no se le anota ningún ingrediente, solo lo que le falta. */
function preparada({ lineaId, renglones }: Linea, propuestos: Propuesta): LineaPreparada {
  const faltantes = renglones
    .filter((_, indice) => aCantidad(propuestos[indice]!.faltante) > 0n)
    .map((renglon) => renglon.nombre);
  const ingredientes = faltantes.length
    ? []
    : propuestos.flatMap(({ articuloId, lotes }) => lotes.map((lote) => ({ articuloId, ...lote })));
  return { lineaId, ingredientes, faltantes };
}

/**
 * De qué lote sale cada ingrediente de toda la venta, en una sola llamada: cada línea es un grupo, y a la que le falta
 * algo Inventarios no le descuenta nada, así las siguientes cuentan con ello.
 */
export async function proponerParaLaVenta(
  inventario: DependenciasDePreparar['inventario'],
  operador: Operador,
  { datos: { bodegaId, fecha, yaTomado }, lineas }: Pedido,
): Promise<LineaPreparada[]> {
  const renglones = lineas.flatMap(({ lineaId, renglones: suyos }) =>
    suyos.map((renglon) => ({ ...renglon, grupo: lineaId })),
  );
  const propuestos = renglones.length
    ? await inventario.proponerLotes(operador, { bodegaId, fecha, renglones, yaTomado })
    : [];
  let desde = 0;
  return lineas.map((linea) => preparada(linea, propuestos.slice(desde, (desde += linea.renglones.length))));
}
