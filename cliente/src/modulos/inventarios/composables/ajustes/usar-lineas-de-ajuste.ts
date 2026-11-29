import { watch, type Ref } from 'vue';
import type { CatalogoDeRenglones } from '../documentos/usar-catalogo-de-renglones';
import {
  cambiarTipoDeLinea,
  lineaDeAjusteNueva,
  quitarLoQueNoAplica,
  type EdicionDeAjuste,
  type EdicionDeLineaDeAjuste,
  type TipoDeLinea,
} from './edicion-de-ajuste';
import type { usarSalidasCorregibles } from './usar-salidas-corregibles';

/** Un error de registro corrige una salida de la bodega del ajuste: al cambiarla, la salida elegida se olvida. */
function alCambiarLaBodega(
  edicion: Ref<EdicionDeAjuste>,
  pedirSalidas: (linea: EdicionDeLineaDeAjuste) => Promise<void> | undefined,
): void {
  watch(
    () => edicion.value.bodegaId,
    () => {
      edicion.value.lineas.forEach((linea) => (linea.movimientoDeOrigenId = null));
      void Promise.all(edicion.value.lineas.map(pedirSalidas));
    },
  );
}

/**
 * Las acciones sobre las líneas del ajuste: agregar, quitar, elegir el artículo (que trae sus lotes y unidades),
 * cambiar entre faltante y sobrante y elegir la causa. La salida que corrige un error de registro se pide en cuanto
 * hay artículo y bodega.
 */
export function usarLineasDeAjuste(
  edicion: Ref<EdicionDeAjuste>,
  catalogo: CatalogoDeRenglones,
  salidas: ReturnType<typeof usarSalidasCorregibles>,
) {
  const pedirSalidas = (linea: EdicionDeLineaDeAjuste) =>
    linea.causa === 'error_de_registro' ? salidas.cargar(linea.articuloId, edicion.value.bodegaId) : undefined;
  alCambiarLaBodega(edicion, pedirSalidas);

  return {
    agregar: () => edicion.value.lineas.push(lineaDeAjusteNueva()),
    quitar: (indice: number) => edicion.value.lineas.splice(indice, 1),
    alCambiarElTipo: (linea: EdicionDeLineaDeAjuste, tipo: TipoDeLinea) => cambiarTipoDeLinea(linea, tipo),
    async alElegirArticulo(linea: EdicionDeLineaDeAjuste): Promise<void> {
      Object.assign(linea, { loteId: null, unidadId: null, movimientoDeOrigenId: null });
      await catalogo.cargarDetalle(linea.articuloId);
      await pedirSalidas(linea);
    },
    async alCambiarLaCausa(linea: EdicionDeLineaDeAjuste): Promise<void> {
      quitarLoQueNoAplica(linea);
      await pedirSalidas(linea);
    },
  };
}
