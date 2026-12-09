import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarEliminacion } from '../usar-eliminacion';
import { apiRubros, type Rubro } from '../../servicios/rubros.api';
import { datosDeRubro, edicionDe, type EdicionDeRubro } from './edicion-de-rubro';

const SIN_REGISTROS: Rubro[] = [];

const guardarRubro = (edicion: EdicionDeRubro) =>
  edicion.id ? apiRubros.actualizar(edicion.id, datosDeRubro(edicion)) : apiRubros.crear(datosDeRubro(edicion));

/** La ventana de los rubros: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeRubros(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeRubro>({ ...edicionDe(), abierta: false });

  function abrir(rubro?: Rubro): void {
    edicion.value = edicionDe(rubro);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNuevo = edicion.value.id === null;
    if (!(await enviar(() => guardarRubro(edicion.value)))) return;
    avisos.exito(esNuevo ? 'Rubro registrado.' : 'Rubro actualizado.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Los rubros de la empresa: listarlos, registrarlos y editarlos en una ventana. */
export function usarRubros() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiRubros.listar(), SIN_REGISTROS, 'No se pudieron cargar los rubros.');
  const ventana = usarVentanaDeRubros(cargar);

  const { eliminar } = usarEliminacion<Rubro>({
    descripcion: (registro) => `el rubro «${registro.nombre}»`,
    consecuencia:
      'Si hay tipos de labor que lo usan, el sistema no lo permitirá: muévalos antes a otro rubro o inactívelo.',
    hecho: 'Rubro eliminado.',
    eliminar: (registro) => apiRubros.eliminar(registro.id),
    recargar: cargar,
  });
  const intercambio = usarIntercambio(apiRubros.intercambio, cargar);

  return { registros, cargando, cargar, intercambio, eliminar, ...ventana };
}
