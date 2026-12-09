import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiEstablecimientos, type Establecimiento } from '../../servicios/establecimientos.api';
import { usarEliminacionDeCatalogo } from '../usar-eliminacion-de-catalogo';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import { ordenarPorFinca } from './detalles-de-establecimiento';
import { datosDeEstablecimiento, edicionDe, type EdicionDeEstablecimiento } from './edicion-de-establecimiento';

const SIN_REGISTROS: Establecimiento[] = [];

const guardarEstablecimiento = (edicion: EdicionDeEstablecimiento) =>
  edicion.id
    ? apiEstablecimientos.actualizar(edicion.id, datosDeEstablecimiento(edicion))
    : apiEstablecimientos.crear(datosDeEstablecimiento(edicion));

/** La ventana de los establecimientos: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeEstablecimientos(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const habilitadas = usarEspeciesHabilitadas();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeEstablecimiento>({ ...edicionDe(), abierta: false });

  function abrir(establecimiento?: Establecimiento): void {
    edicion.value = edicionDe(establecimiento, habilitadas.value);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNuevo = edicion.value.id === null;
    if (!(await enviar(() => guardarEstablecimiento(edicion.value)))) return;
    avisos.exito(esNuevo ? 'Establecimiento registrado.' : 'Establecimiento actualizado.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

const usarEliminacionDeEstablecimiento = (alEliminar: () => Promise<void>) =>
  usarEliminacionDeCatalogo(
    {
      titulo: 'Eliminar establecimiento',
      nombreConArticulo: 'el establecimiento de la finca',
      aviso: 'Establecimiento eliminado.',
      nombreDe: (registro: Establecimiento) => registro.localidadNombre,
      eliminar: (registro: Establecimiento) => apiEstablecimientos.eliminar(registro.id),
    },
    alEliminar,
  );

/** Los establecimientos de la empresa: listarlos por finca, registrarlos, editarlos y eliminarlos. Solo se exportan. */
export function usarEstablecimientos() {
  const {
    datos: traidos,
    cargando,
    cargar,
  } = usarCarga(() => apiEstablecimientos.listar(), SIN_REGISTROS, 'No se pudieron cargar los establecimientos.');
  const ventana = usarVentanaDeEstablecimientos(cargar);
  const { eliminar } = usarEliminacionDeEstablecimiento(cargar);
  const intercambio = usarIntercambio(apiEstablecimientos.intercambio, cargar);

  return {
    registros: computed(() => ordenarPorFinca(traidos.value)),
    cargando,
    intercambio,
    eliminar,
    ...ventana,
  };
}
