import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { AvisoDeSalida } from '../../servicios/compras.api';
import { apiConteos, type FaltanteDelConteo, type FichaDeConteo } from '../../servicios/conteos.api';
import { faltanteNuevo, datosDelFaltante, type EdicionDeFaltante } from './edicion-de-faltante';
import { usarLlamada } from './usar-llamada';
import { rotuloDeFaltante } from './textos-de-conteos';

interface VentanaDeFaltante extends EdicionDeFaltante {
  abierta: boolean;
  animal: FaltanteDelConteo | null;
}

/** La lista de faltantes: solo hay en un conteo cerrado que se hizo por arete. */
function usarLista(ficha: Ref<FichaDeConteo | null>) {
  const faltantes = ref<FaltanteDelConteo[]>([]);

  async function cargar(): Promise<void> {
    const actual = ficha.value;
    faltantes.value = [];
    if (!actual || actual.estado !== 'cerrado' || actual.animalesContados === 0) return;
    try {
      faltantes.value = await apiConteos.faltantes(actual.id);
    } catch (error) {
      usarAvisos().error(
        error instanceof Error ? error.message : 'No se pudo traer la lista de animales que faltaron.',
      );
    }
  }

  return { faltantes, cargar };
}

/** Lo fiscal que avisó el servidor (p. ej. el IVA por faltante) se queda en pantalla hasta que se cierre. */
function usarAvisosFiscales() {
  const avisos = ref<AvisoDeSalida[]>([]);
  return { avisos, cerrarAvisos: (): void => void (avisos.value = []) };
}

/**
 * Los animales que faltaron en un conteo por arete ya cerrado, y darlos de baja (extravío o robo) con la fecha del
 * conteo, mostrando los avisos fiscales de §3.9. La lista se trae sola al cerrar; quien no puede dar de baja la ve igual.
 */
export function usarFaltantesDelConteo(ficha: Ref<FichaDeConteo | null>, despues: () => Promise<void>) {
  const { enviando, errores, llamar } = usarLlamada();
  const lista = usarLista(ficha);
  const { avisos, cerrarAvisos } = usarAvisosFiscales();
  const ventana = ref<VentanaDeFaltante>({ ...faltanteNuevo(), abierta: false, animal: null });

  function abrir(animal: FaltanteDelConteo): void {
    ventana.value = { ...faltanteNuevo(), abierta: true, animal };
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const { animal } = ventana.value;
    const datos = animal ? datosDelFaltante(animal.animalId, ventana.value) : null;
    if (!datos || !animal || !ficha.value) return;
    const id = ficha.value.id;
    const registrada = await llamar(() => apiConteos.registrarFaltante(id, datos));
    if (!registrada) return;
    avisos.value = registrada.avisos;
    usarAvisos().exito(`${rotuloDeFaltante(animal)} se dio de baja como faltante del conteo.`);
    ventana.value.abierta = false;
    await despues();
  }

  return { ...lista, ventana, avisos, enviando, errores, abrir, guardar, cerrarAvisos };
}
