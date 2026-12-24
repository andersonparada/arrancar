import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiPesajes, type HistorialDePesos, type PesajeConGanancia } from '../../servicios/pesajes.api';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import { claveNueva } from './captura-de-manga';
import {
  datosDeEdicionDePesaje,
  pesajeCerrado,
  pesajeNuevo,
  pesajeParaCorregir,
  type EdicionDePesaje,
} from './edicion-de-pesaje';

type Unidad = ReturnType<typeof usarUnidadDePeso>;

/** La ventana de pesar al animal o de corregir un pesaje: al guardar, recarga los pesos. */
function usarVentanaDePesaje(animalId: string, unidad: Unidad, recargar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDePesaje>(pesajeCerrado());
  /** La misma clave para todos los intentos de guardar lo mismo: si la señal se cae, no se duplica. */
  let clave = claveNueva();

  function abrir(pesaje?: PesajeConGanancia): void {
    edicion.value = pesaje ? pesajeParaCorregir(pesaje, unidad.unidad.value) : pesajeNuevo();
    errores.value = {};
    clave = claveNueva();
  }

  async function guardar(): Promise<void> {
    const datos = datosDeEdicionDePesaje(edicion.value, unidad.unidad.value);
    if (!datos) {
      errores.value = { pesoKg: 'Escriba el peso como un número mayor que cero, con hasta 2 decimales.' };
      return;
    }
    const id = edicion.value.id;
    const nuevo = { ...datos, animalId, jornadaId: null, claveDeCaptura: clave };
    if (!(await enviar(() => (id ? apiPesajes.actualizar(id, datos) : apiPesajes.registrar(nuevo))))) return;
    usarAvisos().exito(id ? 'Pesaje corregido.' : 'Pesaje registrado.');
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Eliminar un pesaje, después de decir cuál es. */
function usarEliminacionDePesaje(recargar: () => Promise<void>, unidad: Unidad) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  async function eliminar(pesaje: PesajeConGanancia): Promise<void> {
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar pesaje',
      mensaje:
        `¿Eliminar el pesaje del ${formatearFecha(pesaje.fecha)} (${unidad.mostrar(pesaje.pesoKg)})? ` +
        'Es para uno que se anotó por error: el peso desaparece de la historia del animal.',
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiPesajes.eliminar(pesaje.id)))) return;
    avisos.exito('Pesaje eliminado.');
    await recargar();
  }

  return { eliminar };
}

/** La pestaña Pesos de la ficha del animal: su historia con la ganancia diaria, y pesarlo o corregirlo. */
export function usarPesosDelAnimal(animalId: string) {
  const sesion = usarSesion();
  const unidad = usarUnidadDePeso();
  const {
    datos: historial,
    cargando,
    cargar,
  } = usarCarga<HistorialDePesos | null>(
    () => (sesion.puede('ganaderia.pesajes.ver') ? apiPesajes.historialDelAnimal(animalId) : Promise.resolve(null)),
    null,
    'No se pudieron cargar los pesos del animal.',
  );

  return {
    historial,
    cargando,
    unidad,
    ventana: usarVentanaDePesaje(animalId, unidad, cargar),
    ...usarEliminacionDePesaje(cargar, unidad),
  };
}
