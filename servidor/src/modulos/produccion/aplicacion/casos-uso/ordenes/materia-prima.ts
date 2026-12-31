import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCantidad, deCantidad, dividir } from '../../../dominio/decimales.js';
import { LoteMalEscrito } from '../../../dominio/errores-de-orden.js';
import type { ConsumoSolicitado, SolicitudDeOrden } from '../../dto/orden.dto.js';
import type { RenglonDto, VersionDto } from '../../dto/receta.dto.js';
import type { InventarioParaOrdenes } from '../../puertos/inventario-para-ordenes.js';

/** Cuántas unidades de la receta se miden para saber cuántas de la base trae una, sin perder decimales. */
const MUESTRA = 10_000n;

export function materiaPrimaDe(version: VersionDto): RenglonDto {
  const base = version.renglones.find((renglon) => renglon.esBase);
  // Publicar la receta ya lo exige.
  if (!base) throw new LoteMalEscrito('La receta no dice cuál es su materia prima.');
  return base;
}

/** Lo que se usó de la materia prima o, con «Se perdió todo», lo que se perdió. */
function loGastado(solicitud: SolicitudDeOrden, base: RenglonDto) {
  const suyos = solicitud.consumos.filter(
    (c) => c.renglonId === base.id && base.articulos.some((a) => a.articuloId === c.articuloId),
  );
  const usado = suyos.some((c) => aCantidad(c.usada) > 0n);
  const cantidadDe = (c: ConsumoSolicitado) => (usado ? c.usada : c.perdida);
  return suyos
    .filter((c) => aCantidad(cantidadDe(c)) > 0n)
    .map((c) => ({ articuloId: c.articuloId, unidadId: c.unidadId, cantidad: cantidadDe(c) }));
}

/** Lo preparado de un lote de varios productos, en la unidad de la receta. */
export async function preparadaDe(
  inventario: InventarioParaOrdenes,
  operador: Operador,
  { solicitud, version }: { solicitud: SolicitudDeOrden; version: VersionDto },
): Promise<string> {
  const base = materiaPrimaDe(version);
  const gastado = loGastado(solicitud, base);
  if (!gastado.length) throw new LoteMalEscrito(`Anote cuánto usó de «${base.nombre}».`);
  const muestras = gastado.map((g) => ({
    ...{ articuloId: g.articuloId, unidadId: version.unidadId },
    cantidad: MUESTRA.toString(),
  }));
  const medidos = await inventario.medir(operador, [...gastado, ...muestras], true);
  const total = gastado.reduce((suma, _, i) => {
    const enBase = aCantidad(medidos[i]!.cantidadBase);
    const porMuestra = aCantidad(medidos[gastado.length + i]!.cantidadBase);
    return suma + dividir(enBase * MUESTRA * 10_000n, porMuestra);
  }, 0n);
  return deCantidad(total);
}
