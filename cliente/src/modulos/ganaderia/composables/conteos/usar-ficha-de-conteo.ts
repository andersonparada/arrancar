import { computed, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiConteos, type FichaDeConteo } from '../../servicios/conteos.api';
import { usarAnulacion } from '../salidas/usar-anulacion';
import { resumenDeLasLineas } from './edicion-de-lineas';
import { usarLlamada } from './usar-llamada';
import { queFaltaParaCerrar, tituloDeConteo } from './textos-de-conteos';
import { usarFaltantesDelConteo } from './usar-faltantes-del-conteo';
import { usarLineasDelConteo } from './usar-lineas-del-conteo';

/** Cerrar el conteo: dice qué va a pasar y espera que el operador lo confirme. */
function usarCierre(ficha: Ref<FichaDeConteo | null>, alCerrar: (ficha: FichaDeConteo) => void) {
  const avisos = usarAvisos();
  const { enviando, llamar } = usarLlamada();

  async function cerrar(): Promise<void> {
    const actual = ficha.value;
    if (!actual) return;
    const confirmado = await avisos.confirmar({
      titulo: 'Cerrar el conteo',
      mensaje:
        `${tituloDeConteo(actual)}: ${resumenDeLasLineas(actual.lineas)}. Al cerrar se compara con las cabezas que el ` +
        'sistema tenía en la finca ese día y ya no se podrá cambiar lo contado (solo anular el conteo). El conteo no ' +
        'da de alta ni de baja animales por sí solo.',
      textoConfirmar: 'Cerrar el conteo',
    });
    if (!confirmado) return;
    const cerrado = await llamar(() => apiConteos.cerrar(actual.id));
    if (!cerrado) return;
    avisos.exito('Conteo cerrado: vea cómo quedó contra el sistema.');
    alCerrar(cerrado);
  }

  return { cerrar, cerrando: enviando };
}

/** Anular el conteo: pide el motivo y recarga la ficha. */
const usarAnulacionDeConteo = (despues: () => Promise<void>) =>
  usarAnulacion<FichaDeConteo>({
    anular: (conteo, motivo) => apiConteos.anular(conteo.id, motivo),
    exito: (conteo) => `Conteo de ${tituloDeConteo(conteo)} anulado.`,
    despues,
  });

/** La ficha de un conteo: lo contado (editable mientras está abierto), el cierre, los faltantes y la anulación. */
export function usarFichaDeConteo(conteoId: string) {
  const {
    datos: ficha,
    cargando,
    cargar,
  } = usarCarga<FichaDeConteo | null>(() => apiConteos.obtener(conteoId), null, 'No se pudo cargar el conteo.');
  const lineas = usarLineasDelConteo(ficha, (nueva) => (ficha.value = nueva));
  const cierre = usarCierre(ficha, (nueva) => (ficha.value = nueva));
  const faltantes = usarFaltantesDelConteo(ficha, cargar);
  watch(ficha, faltantes.cargar);

  return {
    ficha,
    cargando,
    recargar: cargar,
    lineas,
    paraCerrar: computed(() => queFaltaParaCerrar(lineas.sinGuardar.value, ficha.value?.lineas.length ?? 0)),
    cierre,
    faltantes,
    anulacion: usarAnulacionDeConteo(cargar),
  };
}
