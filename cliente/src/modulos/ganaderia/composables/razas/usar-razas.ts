import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarEliminacionDeCatalogo } from '../usar-eliminacion-de-catalogo';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import { apiRazas, type Raza } from '../../servicios/razas.api';
import { datosDeRaza, edicionDe, type EdicionDeRaza } from './edicion-de-raza';

const SIN_REGISTROS: Raza[] = [];

const guardarRaza = (edicion: EdicionDeRaza) =>
  edicion.id ? apiRazas.actualizar(edicion.id, datosDeRaza(edicion)) : apiRazas.crear(datosDeRaza(edicion));

/** La ventana de las razas: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeRazas(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const habilitadas = usarEspeciesHabilitadas();
  const edicion = ref<EdicionDeRaza>({ ...edicionDe(), abierta: false });

  function abrir(raza?: Raza): void {
    edicion.value = edicionDe(raza, habilitadas.value[0]);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNuevo = edicion.value.id === null;
    if (!(await enviar(() => guardarRaza(edicion.value)))) return;
    avisos.exito(esNuevo ? 'Raza registrada.' : 'Raza actualizada.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Las razas de la empresa: listarlos, registrarlos y editarlos en una ventana. */
export function usarRazas() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiRazas.listar(), SIN_REGISTROS, 'No se pudieron cargar las razas.');
  const ventana = usarVentanaDeRazas(cargar);
  const { eliminar } = usarEliminacionDeCatalogo<Raza>(
    {
      titulo: 'Eliminar raza',
      nombreConArticulo: 'la raza',
      aviso: 'Raza eliminada.',
      nombreDe: (registro) => registro.nombre,
      eliminar: (registro) => apiRazas.eliminar(registro.id),
    },
    cargar,
  );

  const intercambio = usarIntercambio(apiRazas.intercambio, cargar);

  return { registros, cargando, cargar, intercambio, eliminar, ...ventana };
}
