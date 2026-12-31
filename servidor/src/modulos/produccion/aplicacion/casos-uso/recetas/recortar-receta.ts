import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import { aCentavos } from '../../../dominio/decimales.js';
import type { DatosDeVersion } from '../../../dominio/receta.js';
import type { RecetaDto, VistaDeRecetas } from '../../dto/receta.dto.js';

type VersionCompleta = RecetaDto['versiones'][number];

const sinDinero = ({ manoDeObra: _mano, gastosIndirectos: _gastos, productos, ...version }: VersionCompleta) => ({
  ...version,
  productos: productos.map(({ precioDeReferencia: _precio, ...producto }) => producto),
});

/** Sin `produccion.costos.ver` la receta sale sin sueldos, gas ni precios. */
export function recetaParaVer(receta: RecetaDto, { verCostos }: VistaDeRecetas): RecetaDto {
  if (verCostos) return receta;
  return { ...receta, versiones: receta.versiones.map(sinDinero) };
}

/** Los precios que ya había, por artículo: lo de un producto nuevo queda sin precio. */
function conLoQueHabia(productos: DatosDeVersion['productos'], anterior: DatosDeVersion | null) {
  return productos.map((producto) => {
    const previo = anterior?.productos.find((uno) => uno.articuloId === producto.articuloId);
    return {
      ...producto,
      precioDeReferencia: previo?.precioDeReferencia ?? null,
      sinIva: previo?.sinIva ?? false,
      usarSiemprePrecio: previo?.usarSiemprePrecio ?? false,
    };
  });
}

const traeDinero = ({ manoDeObra, gastosIndirectos, productos }: DatosDeVersion): boolean =>
  aCentavos(manoDeObra) > 0n ||
  aCentavos(gastosIndirectos) > 0n ||
  productos.some((producto) => producto.precioDeReferencia !== null);

/**
 * Quien no ve costos no escribe sueldos, gas ni precios: si los manda, se rechaza; si no, quedan los que ya había.
 * @throws AccesoDenegado.
 */
export function montosSegunLaVista(
  datos: DatosDeVersion,
  anterior: DatosDeVersion | null,
  { verCostos }: VistaDeRecetas,
): DatosDeVersion {
  if (verCostos) return datos;
  if (traeDinero(datos)) {
    throw new AccesoDenegado('No tiene permiso para escribir sueldos, gas ni precios en la receta.');
  }
  return {
    ...datos,
    manoDeObra: anterior?.manoDeObra ?? '0',
    gastosIndirectos: anterior?.gastosIndirectos ?? '0',
    productos: conLoQueHabia(datos.productos, anterior),
  };
}
