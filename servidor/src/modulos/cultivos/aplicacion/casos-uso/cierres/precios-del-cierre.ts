import { PrecioEnFincaInvalido, PrecioParaRepartirFaltante } from '../../../dominio/errores-de-cierres.js';
import type { PrecioUsado, PreciosParaRepartir } from '../../../dominio/liquidacion-del-cierre.js';
import type { AvisoDeCierre, SolicitudDeCierre } from '../../dto/cierre.dto.js';
import type { ConsultasParaCerrar } from '../../puertos/cierres.js';

const FORMA_DEL_PRECIO = /^\d{1,9}(\.\d{1,6})?$/;

/** El precio en quetzales por unidad base, en millonésimas. @throws PrecioEnFincaInvalido si no es un número mayor que cero. */
export function precioEnMillonesimas(precio: string, articuloId: string): number {
  if (!FORMA_DEL_PRECIO.test(precio)) throw new PrecioEnFincaInvalido(articuloId);
  const [enteros = '0', decimales = ''] = precio.split('.');
  const millonesimas = Number(enteros + decimales.padEnd(6, '0'));
  if (millonesimas <= 0) throw new PrecioEnFincaInvalido(articuloId);
  return millonesimas;
}

export const precioComoTexto = (millonesimas: number): string =>
  `${Math.floor(millonesimas / 1_000_000)}.${String(millonesimas % 1_000_000).padStart(6, '0')}`;

/** Los precios con que repartir los artículos sin precio copiado: los anotados en el cierre y los del catálogo del cultivo. */
export async function preciosParaRepartir(
  costos: ConsultasParaCerrar,
  entrada: { cultivoId: string; solicitud: SolicitudDeCierre },
): Promise<PreciosParaRepartir> {
  const anotados = new Map(
    (entrada.solicitud.preciosEnFinca ?? []).map(({ articuloId, precio }) => [
      articuloId,
      precioEnMillonesimas(precio, articuloId),
    ]),
  );
  const delCatalogo = await costos.preciosDelCatalogo(entrada.cultivoId);
  const catalogo = new Map(
    delCatalogo.map(({ articuloId, precioDeReferencia }) => [
      articuloId,
      precioEnMillonesimas(precioDeReferencia, articuloId),
    ]),
  );
  return { anotados, catalogo };
}

/** El aviso de cada artículo repartido con el precio del catálogo; sin `costos.ver` no dice el precio. */
export function avisosDePrecios(usados: readonly PrecioUsado[], verCostos: boolean): AvisoDeCierre[] {
  return usados
    .filter((usado) => usado.origen === 'catalogo')
    .map((usado) => {
      const precio = verCostos ? ` (Q ${precioComoTexto(usado.precioEnMillonesimas)} por unidad)` : '';
      const otro = verCostos
        ? 'anote su precio en finca si es otro'
        : 'quien vea los costos puede anotar el de la finca';
      return {
        codigo: 'precio_de_referencia_del_catalogo',
        mensaje: `El costo de ${usado.articuloNombre} se repartió con el precio de referencia del catálogo${precio}: ${otro}.`,
      };
    });
}

/** El mismo error pidiendo el precio con la unidad del producto, para que se anote en quetzales por esa unidad. */
export async function conLaUnidad(
  costos: ConsultasParaCerrar,
  error: PrecioParaRepartirFaltante,
): Promise<PrecioParaRepartirFaltante> {
  const detalles = error.detalles as { articuloId: string; nombre: string };
  const unidades = await costos.unidadesDeArticulos([detalles.articuloId]);
  return new PrecioParaRepartirFaltante({ ...detalles, unidad: unidades[detalles.articuloId] });
}
