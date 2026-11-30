import { onBeforeUnmount, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiTraslados, type BoletaDeTraslado } from '../../servicios/traslados.api';
import { usarVentanaDeMotivo } from '../compartido/usar-ventana-de-motivo';
import { tituloDeLaBoleta } from './boleta-de-traslado';
import { usarRecepcionDeTraslado } from './usar-recepcion-de-traslado';

/**
 * La ficha de un traslado es su boleta: se lee con el id de la salida o de la recepción, se imprime, se recibe (si
 * está en tránsito) y se anula con motivo. Al imprimir, la ventana se llama como la boleta (así se llama el PDF).
 */
export function usarFichaDeTraslado(documentoId: () => string) {
  const avisos = usarAvisos();
  const { datos, cargando, cargar } = usarCarga(
    () => apiTraslados.boleta(documentoId()),
    null as BoletaDeTraslado | null,
    'No se pudo cargar el traslado.',
  );
  const recepcion = usarRecepcionDeTraslado(cargar);
  const anulacion = usarVentanaDeMotivo(
    (motivo) => apiTraslados.anular(datos.value!.documentoId, motivo),
    async () => {
      avisos.exito(`Traslado n.º ${datos.value!.numero} anulado.`);
      await cargar();
    },
  );

  const original = document.title;
  watch(datos, (boleta) => {
    if (boleta) document.title = tituloDeLaBoleta(boleta);
  });
  onBeforeUnmount(() => (document.title = original));

  return { boleta: datos, cargando, recepcion, anulacion, imprimir: () => window.print() };
}
