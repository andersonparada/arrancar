import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiBajas, type FichaDeBaja } from '../../servicios/bajas.api';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import { tituloDeBaja } from './detalles-de-salidas';
import { usarAnulacion } from './usar-anulacion';
import { usarDocumentosDeRespaldo } from './usar-documentos-de-respaldo';

/** La ficha de una baja: sus datos, su soporte, sus papeles y la anulación. */
export function usarFichaDeBaja(bajaId: string) {
  const {
    datos: ficha,
    cargando,
    cargar,
  } = usarCarga<FichaDeBaja | null>(() => apiBajas.obtener(bajaId), null, 'No se pudo cargar la baja.');

  return {
    ficha,
    cargando,
    recargar: cargar,
    mostrarPeso: usarUnidadDePeso().mostrar,
    anulacion: usarAnulacion<FichaDeBaja>({
      anular: (baja, motivo) => apiBajas.anular(baja.id, motivo),
      exito: (baja) => `${tituloDeBaja(baja)} anulada: el animal volvió al hato.`,
      despues: cargar,
    }),
    documentos: usarDocumentosDeRespaldo('baja', () => bajaId, cargar),
  };
}
