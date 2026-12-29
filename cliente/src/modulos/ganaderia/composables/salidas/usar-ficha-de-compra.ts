import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCompras, type FichaDeCompra, type LineaDeCompra } from '../../servicios/compras.api';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import { tituloDeCompra } from './detalles-de-salidas';
import { avisoDeAnulada } from './textos-de-salidas';
import { usarAnulacion } from './usar-anulacion';
import { usarDocumentosDeRespaldo } from './usar-documentos-de-respaldo';
import { usarLineasDelLibro } from './usar-lineas-del-libro';

/** Quitar una línea del libro de la compra: el documento del libro queda libre. */
function usarQuitarLinea(ficha: () => FichaDeCompra | null, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  async function quitar(linea: LineaDeCompra): Promise<void> {
    const compra = ficha();
    if (!compra) return;
    const confirmado = await avisos.confirmar({
      titulo: 'Quitar la factura de la compra',
      mensaje: `¿Quitar esta factura de la ${tituloDeCompra(compra).toLowerCase()}? La factura queda libre en el Libro de compras y el cambio queda en la auditoría.`,
      textoConfirmar: 'Quitar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiCompras.quitarLinea(compra.id, linea.id)))) return;
    avisos.exito('Factura quitada de la compra.');
    await recargar();
  }

  return { quitar };
}

/** La ficha de una compra: sus datos, sus animales, sus facturas del libro, sus papeles y lo que se puede hacer. */
export function usarFichaDeCompra(compraId: string) {
  const {
    datos: ficha,
    cargando,
    cargar,
  } = usarCarga<FichaDeCompra | null>(() => apiCompras.obtener(compraId), null, 'No se pudo cargar la compra.');
  const catalogos = usarCatalogos(['ganaderia.compras.ver']);
  const nombreDeFinca = (id: string): string | null =>
    catalogos.fincas.value.find((finca) => finca.valor === id)?.texto ?? null;

  return {
    ficha,
    cargando,
    recargar: cargar,
    nombreDeFinca,
    mostrarPeso: usarUnidadDePeso().mostrar,
    anulacion: usarAnulacion<FichaDeCompra>({
      anular: (compra, motivo) => apiCompras.anular(compra.id, motivo),
      exito: (compra) => avisoDeAnulada(tituloDeCompra(compra), 'compra', compra.porLotes),
      despues: cargar,
    }),
    documentos: usarDocumentosDeRespaldo('compra', () => compraId, cargar),
    lineas: usarLineasDelLibro(() => ficha.value, cargar),
    ...usarQuitarLinea(() => ficha.value, cargar),
  };
}
