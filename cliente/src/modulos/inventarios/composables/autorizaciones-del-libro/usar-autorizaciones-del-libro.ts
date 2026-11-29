import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAutorizacionesDelLibro, type AutorizacionDelLibro } from '../../servicios/autorizaciones-del-libro.api';
import {
  datosDeAutorizacionDelLibro,
  edicionDe,
  type EdicionDeAutorizacionDelLibro,
} from './edicion-de-autorizacion-del-libro';

const SIN_REGISTROS: AutorizacionDelLibro[] = [];

const guardarAutorizacionDelLibro = (edicion: EdicionDeAutorizacionDelLibro) =>
  edicion.id
    ? apiAutorizacionesDelLibro.actualizar(edicion.id, datosDeAutorizacionDelLibro(edicion))
    : apiAutorizacionesDelLibro.crear(datosDeAutorizacionDelLibro(edicion));

/** La ventana de las autorizaciones del libro: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeAutorizacionesDelLibro(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAutorizacionDelLibro>({ ...edicionDe(), abierta: false });

  function abrir(autorizacionDelLibro?: AutorizacionDelLibro): void {
    edicion.value = edicionDe(autorizacionDelLibro);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNuevo = edicion.value.id === null;
    if (!(await enviar(() => guardarAutorizacionDelLibro(edicion.value)))) return;
    avisos.exito(esNuevo ? 'Autorización del libro registrada.' : 'Autorización del libro actualizada.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Las autorizaciones del libro de la empresa: listarlos, registrarlos y editarlos en una ventana. */
export function usarAutorizacionesDelLibro() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(
    () => apiAutorizacionesDelLibro.listar(),
    SIN_REGISTROS,
    'No se pudieron cargar las autorizaciones del libro.',
  );
  const ventana = usarVentanaDeAutorizacionesDelLibro(cargar);

  return { registros, cargando, cargar, ...ventana };
}
