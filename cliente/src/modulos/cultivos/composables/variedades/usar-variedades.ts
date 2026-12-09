import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiVariedades, type Variedad } from '../../servicios/variedades.api';
import { usarEliminacion } from '../usar-eliminacion';
import { datosDeVariedad, edicionDeVariedad, variedadesOrdenadas, type EdicionDeVariedad } from './edicion-de-variedad';

const SIN_VARIEDADES: Variedad[] = [];

/** La ventana de una variedad: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeVariedad(cultivoId: string, cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeVariedad>({ ...edicionDeVariedad(), abierta: false });

  function abrir(variedad?: Variedad): void {
    edicion.value = edicionDeVariedad(variedad);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const { id } = edicion.value;
    const datos = datosDeVariedad(edicion.value);
    const accion = () => (id ? apiVariedades.actualizar(cultivoId, id, datos) : apiVariedades.crear(cultivoId, datos));
    if (!(await enviar(accion))) return;
    avisos.exito(id ? 'Variedad actualizada.' : 'Variedad registrada.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Las variedades de un cultivo: listarlas, registrarlas, editarlas y eliminarlas si nadie las usa. */
export function usarVariedades(cultivoId: string) {
  const { datos, cargando, cargar } = usarCarga(
    () => apiVariedades.listar(cultivoId),
    SIN_VARIEDADES,
    'No se pudieron cargar las variedades.',
  );
  const { eliminar } = usarEliminacion<Variedad>({
    descripcion: (variedad) => `la variedad «${variedad.nombre}»`,
    consecuencia: 'Si ya hay plantaciones o ciclos con ella, el sistema no lo permitirá: inactívela en su lugar.',
    hecho: 'Variedad eliminada.',
    eliminar: (variedad) => apiVariedades.eliminar(cultivoId, variedad.id),
    recargar: cargar,
  });
  const variedades = computed(() => variedadesOrdenadas(datos.value));
  const intercambio = usarIntercambio(apiVariedades.intercambio, cargar);
  return { variedades, cargando, eliminar, intercambio, ...usarVentanaDeVariedad(cultivoId, cargar) };
}
