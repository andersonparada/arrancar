import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { preciosDeLaCosecha, type PrecioDeLaCosecha } from '../../../dominio/precios-de-la-cosecha.js';
import type { PrecioUsado } from '../../../dominio/precios-para-repartir.js';
import type { DetalleDelPrecioDeCosecha, PrecioDeReferenciaPropuesto } from '../../dto/cierre.dto.js';
import type { ConsultasParaCerrar } from '../../puertos/cierres.js';
import type { CierrePreparado } from './preparar-cierre.js';
import { precioComoTexto } from './precios-del-cierre.js';

const comoCantidad = (diezmilesimas: number): string =>
  `${Math.floor(diezmilesimas / 10_000)}.${String(diezmilesimas % 10_000).padStart(4, '0')}`;

/** El rango de precios como se muestra: sus precios solo los ve quien tiene `costos.ver`; sin él, nada. */
function rangoParaVer(rango: PrecioDeLaCosecha['rango'], verCostos: boolean): DetalleDelPrecioDeCosecha['rango'] {
  if (!rango || !verCostos) return null;
  return {
    ...{ minimo: precioComoTexto(rango.minimoEnMillonesimas), maximo: precioComoTexto(rango.maximoEnMillonesimas) },
    ultimoPrecio: precioComoTexto(rango.ultimoEnMillonesimas),
  };
}

/** El precio de la cosecha como se muestra: sin `costos.ver` los precios, el valor y el rango salen nulos. */
function precioDeCosechaParaVer(
  precio: PrecioDeLaCosecha,
  unidad: string,
  verCostos: boolean,
): PrecioDeReferenciaPropuesto {
  return {
    ...{ articuloId: precio.articuloId, articuloNombre: precio.articuloNombre, unidad, origen: 'cosecha' },
    precio: verCostos ? precioComoTexto(precio.promedioEnMillonesimas) : null,
    cosecha: {
      cantidad: comoCantidad(precio.cantidadEnDiezmilesimas),
      valor: verCostos ? deCentavos(precio.valorEnCentavos) : null,
      cosechas: precio.cosechas,
      ultimaFecha: precio.ultimaFecha,
      rango: rangoParaVer(precio.rango, verCostos),
    },
  };
}

const precioUsadoParaVer = (usado: PrecioUsado, unidad: string, verCostos: boolean): PrecioDeReferenciaPropuesto => ({
  ...{ articuloId: usado.articuloId, articuloNombre: usado.articuloNombre, unidad, origen: usado.origen },
  precio: verCostos ? precioComoTexto(usado.precioEnMillonesimas) : null,
  cosecha: null,
});

/**
 * Todos los precios con que el cierre reparte el costo, cada uno con su origen y su unidad: los que copiaron las cosechas
 * (por artículo: promedio ponderado, número de cosechas y rango) y, aparte, los anotados o del catálogo para los renglones
 * que no traían precio. Un artículo con renglones de las dos clases sale en dos filas.
 */
export async function preciosDeLaPropuesta(
  costos: ConsultasParaCerrar,
  entrada: { preparado: CierrePreparado; verCostos: boolean },
): Promise<PrecioDeReferenciaPropuesto[]> {
  const { preparado, verCostos } = entrada;
  const delConjunto = preparado.renglones.filter((renglon) => renglon.papel !== 'subproducto');
  const copiados = preciosDeLaCosecha(delConjunto);
  const usados = preparado.liquidacion.preciosUsados;
  const ids = [...new Set([...copiados, ...usados].map((precio) => precio.articuloId))];
  const unidades = await costos.unidadesDeArticulos(ids);
  const unidadDe = (id: string) => unidades[id] ?? 'unidad';
  return [
    ...copiados.map((precio) => precioDeCosechaParaVer(precio, unidadDe(precio.articuloId), verCostos)),
    ...usados.map((usado) => precioUsadoParaVer(usado, unidadDe(usado.articuloId), verCostos)),
  ];
}
