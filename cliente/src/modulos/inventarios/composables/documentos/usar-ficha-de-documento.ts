import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiDocumentos, esDeOtroOrigen, type Documento } from '../../servicios/documentos.api';
import { usarVentanaDeMotivo } from '../compartido/usar-ventana-de-motivo';
import { tituloDeDocumento } from './detalles-de-documento';
import { usarFelDeDocumento } from './usar-fel-de-documento';

/**
 * La ficha de un documento, su anulación (pide el motivo, dice qué pasará y recalcula al guardar) y, en la salida
 * especial, la factura FEL.
 */
export function usarFichaDeDocumento(documentoId: string) {
  const avisos = usarAvisos();
  const { datos, cargando, cargar } = usarCarga(
    () => apiDocumentos.obtener(documentoId),
    null as Documento | null,
    'No se pudo cargar el documento.',
  );
  const anulacion = usarVentanaDeMotivo(
    (motivo) => {
      const { id, clase, documentoRelacionadoId, moduloDeOrigen } = datos.value!;
      if (moduloDeOrigen || esDeOtroOrigen(clase))
        throw new Error('Este documento se anula desde donde se creó (el ajuste, la venta o el módulo que lo ordenó).');
      return apiDocumentos.anular({ id, clase, documentoRelacionadoId }, motivo);
    },
    async () => {
      avisos.exito(`${tituloDeDocumento(datos.value!)} anulado.`);
      await cargar();
    },
  );

  return { documento: datos, cargando, recargar: cargar, ...anulacion, fel: usarFelDeDocumento(datos) };
}
