import { conRasgo, type Especie } from '../especies';
import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiConteos, type FichaDeConteo } from '../../servicios/conteos.api';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import { alcanceDe } from './alcance-de-conteo';
import { usarLlamada } from './usar-llamada';
import { datosDeLineas, edicionDeLineas, erroresDeLineas, filaNueva, totalDeCabezas } from './edicion-de-lineas';

/** La especie de una fila sin lote: las aves solo se cuentan por lote. */
const primeraSuelta = (especies: readonly Especie[]): Especie => conRasgo(especies, 'porAnimal')[0] ?? 'bovino';

/** Las filas que se escriben: se vuelven a armar con lo que tiene el servidor cada vez que cambia la ficha. */
function usarFilas(ficha: Ref<FichaDeConteo | null>) {
  const edicion = ref(edicionDeLineas([]));
  const guardado = ref('');
  const intento = ref(false);
  const especies = usarEspeciesHabilitadas();

  watch(
    ficha,
    (nueva) => {
      edicion.value = edicionDeLineas(nueva?.lineas ?? [], nueva?.alcance);
      guardado.value = JSON.stringify(edicion.value);
      intento.value = false;
    },
    { immediate: true },
  );
  return {
    edicion,
    intento,
    especies,
    sinGuardar: computed(() => JSON.stringify(edicion.value) !== guardado.value),
    total: computed(() => totalDeCabezas(edicion.value)),
    /** Los errores de las filas solo se ven después de intentar guardar: antes, una fila nueva vacía no es un error. */
    erroresDeFilas: computed(() => (intento.value ? erroresDeLineas(edicion.value) : {})),
    agregar: () => edicion.value.filas.push(filaNueva(edicion.value, primeraSuelta(especies.value))),
    quitar: (clave: number) => (edicion.value.filas = edicion.value.filas.filter((fila) => fila.clave !== clave)),
  };
}

/** Lo contado por corte mientras el conteo está abierto: filas que se agregan, se quitan y se guardan juntas. */
export function usarLineasDelConteo(ficha: Ref<FichaDeConteo | null>, alGuardar: (ficha: FichaDeConteo) => void) {
  const { enviando, errores, llamar } = usarLlamada();
  const filas = usarFilas(ficha);

  async function guardar(): Promise<boolean> {
    filas.intento.value = true;
    const lineas = datosDeLineas(filas.edicion.value);
    if (!lineas || !ficha.value) return false;
    const id = ficha.value.id;
    const alcance = alcanceDe(filas.edicion.value.porPotrero);
    const guardada = await llamar(() => apiConteos.registrarLineas(id, alcance, lineas));
    if (!guardada) return false;
    usarAvisos().exito('Lo contado quedó guardado.');
    alGuardar(guardada);
    return true;
  }

  return { ...filas, enviando, errores, guardar };
}
