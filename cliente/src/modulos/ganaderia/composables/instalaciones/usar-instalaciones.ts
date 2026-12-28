import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarEliminacionDeCatalogo } from '../usar-eliminacion-de-catalogo';
import { apiInstalaciones, type Instalacion } from '../../servicios/instalaciones.api';
import { datosDeInstalacion, edicionDe, type EdicionDeInstalacion } from './edicion-de-instalacion';

const SIN_REGISTROS: Instalacion[] = [];

const guardarInstalacion = (edicion: EdicionDeInstalacion) =>
  edicion.id
    ? apiInstalaciones.actualizar(edicion.id, datosDeInstalacion(edicion))
    : apiInstalaciones.crear(datosDeInstalacion(edicion));

/** La ventana de las instalaciones: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeInstalaciones(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeInstalacion>({ ...edicionDe(), abierta: false });

  function abrir(instalacion?: Instalacion): void {
    edicion.value = edicionDe(instalacion);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNuevo = edicion.value.id === null;
    if (!(await enviar(() => guardarInstalacion(edicion.value)))) return;
    avisos.exito(esNuevo ? 'Instalación registrada.' : 'Instalación actualizada.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Las instalaciones de la empresa: listarlas, registrarlas, editarlas en una ventana y eliminarlas. */
export function usarInstalaciones() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiInstalaciones.listar(), SIN_REGISTROS, 'No se pudieron cargar las instalaciones.');
  const ventana = usarVentanaDeInstalaciones(cargar);

  const { fincas } = usarCatalogos(['ganaderia.instalaciones.crear', 'ganaderia.instalaciones.editar']);
  const { eliminar } = usarEliminacionDeCatalogo<Instalacion>(
    {
      titulo: 'Eliminar instalación',
      nombreConArticulo: 'la instalación',
      femenino: true,
      aviso: 'Instalación eliminada.',
      nombreDe: (registro) => registro.nombre,
      eliminar: (registro) => apiInstalaciones.eliminar(registro.id),
    },
    cargar,
  );
  const intercambio = usarIntercambio(apiInstalaciones.intercambio, cargar);

  return { registros, cargando, cargar, intercambio, fincas, eliminar, ...ventana };
}
