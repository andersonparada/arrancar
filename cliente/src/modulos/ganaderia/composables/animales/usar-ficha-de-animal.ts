import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAnimales, type FichaDeAnimal } from '../../servicios/animales.api';
import {
  datosDeIdentificacion,
  datosDeReclasificacion,
  identificacionCerrada,
  identificacionDe,
  reclasificacionCerrada,
  reclasificacionDe,
  type EdicionDeIdentificacion,
  type EdicionDeReclasificacion,
} from './edicion-de-cambios';
import { tituloDeAnimal } from './filtros-del-hato';
import { lineaDeTiempo } from './linea-de-tiempo';

type FichaActual = () => FichaDeAnimal | null;

/** La ventana de «Cambiar categoría»: se abre con lo que el animal tiene y, al guardar, recarga la ficha. */
function usarReclasificacion(ficha: FichaActual, recargar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeReclasificacion>(reclasificacionCerrada());

  function abrir(): void {
    const actual = ficha();
    if (actual) edicion.value = reclasificacionDe(actual);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const actual = ficha();
    if (!actual || !(await enviar(() => apiAnimales.reclasificar(actual.id, datosDeReclasificacion(edicion.value)))))
      return;
    usarAvisos().exito('Categoría actualizada.');
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** La ventana de «Cambiar arete» y «Cambiar DIIO»: el número viejo queda en la historia del animal. */
function usarCambioDeIdentificacion(ficha: FichaActual, recargar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeIdentificacion>(identificacionCerrada());

  function abrir(campo: 'arete' | 'diio'): void {
    const actual = ficha();
    if (actual) edicion.value = identificacionDe(actual, campo);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const actual = ficha();
    const datos = datosDeIdentificacion(edicion.value);
    if (!actual || !(await enviar(() => apiAnimales.cambiarIdentificacion(actual.id, datos)))) return;
    usarAvisos().exito(datos.campo === 'arete' ? 'Arete actualizado.' : 'DIIO actualizado.');
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/**
 * Eliminar un animal registrado por error, después de confirmar qué se va a perder. Con historia no se puede: el
 * servidor lo dice con su mensaje y el animal se da de baja.
 */
function usarEliminacion(ficha: FichaActual) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  async function eliminar(): Promise<boolean> {
    const actual = ficha();
    if (!actual) return false;
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar animal',
      mensaje:
        `¿Eliminar al animal «${tituloDeAnimal(actual)}»? Es para un animal que se registró por error: ` +
        'se borra con su alta y no se puede deshacer. Si ya tiene historia, el sistema no lo permitirá.',
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiAnimales.eliminar(actual.id)))) return false;
    avisos.exito('Animal eliminado.');
    return true;
  }

  return { eliminar };
}

/** La ficha de un animal: sus datos, su línea de tiempo y lo que se le puede cambiar. */
export function usarFichaDeAnimal(animalId: string) {
  const {
    datos: ficha,
    cargando,
    cargar,
  } = usarCarga<FichaDeAnimal | null>(() => apiAnimales.obtener(animalId), null, 'No se pudo cargar el animal.');
  const actual: FichaActual = () => ficha.value;
  const router = useRouter();

  return {
    ficha,
    recargar: cargar,
    /** Abre «Mover» con este animal ya marcado. */
    mover: () => router.push({ name: 'ganaderia.mover', query: { animalId } }),
    vender: () => router.push({ name: 'ganaderia.ventas.nueva', query: { animalId } }),
    darDeBaja: () => router.push({ name: 'ganaderia.bajas.nueva', query: { animalId } }),
    cargando,
    eventos: computed(() => (ficha.value ? lineaDeTiempo(ficha.value) : [])),
    reclasificacion: usarReclasificacion(actual, cargar),
    identificacion: usarCambioDeIdentificacion(actual, cargar),
    ...usarEliminacion(actual),
  };
}
