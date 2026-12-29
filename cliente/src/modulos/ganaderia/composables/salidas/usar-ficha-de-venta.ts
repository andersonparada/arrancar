import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiVentas, type FichaDeVenta } from '../../servicios/ventas.api';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import { tituloDeVenta } from './detalles-de-salidas';
import { avisoDeAnulada } from './textos-de-salidas';
import { usarAnulacion } from './usar-anulacion';
import { usarDocumentosDeRespaldo } from './usar-documentos-de-respaldo';
import { usarLigaDeVenta } from './usar-liga-de-venta';

/** La ficha de una venta: sus datos, sus animales, su documento, sus papeles y lo que se puede hacer. */
export function usarFichaDeVenta(ventaId: string) {
  const {
    datos: ficha,
    cargando,
    cargar,
  } = usarCarga<FichaDeVenta | null>(() => apiVentas.obtener(ventaId), null, 'No se pudo cargar la venta.');
  const catalogos = usarCatalogos(['ganaderia.ventas.ver']);
  const nombreDeFinca = (id: string): string | null =>
    catalogos.fincas.value.find((finca) => finca.valor === id)?.texto ?? null;

  return {
    ficha,
    cargando,
    recargar: cargar,
    nombreDeFinca,
    peso: usarUnidadDePeso().deLaEmpresa,
    anulacion: usarAnulacion<FichaDeVenta>({
      anular: (venta, motivo) => apiVentas.anular(venta.id, motivo),
      exito: (venta) => avisoDeAnulada(tituloDeVenta(venta), 'venta', venta.porLotes),
      despues: cargar,
    }),
    documentos: usarDocumentosDeRespaldo('venta', () => ventaId, cargar),
    liga: usarLigaDeVenta(cargar),
  };
}
