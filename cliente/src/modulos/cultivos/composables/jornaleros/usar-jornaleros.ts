import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarEliminacion } from '../usar-eliminacion';
import { apiJornaleros, type Jornalero } from '../../servicios/jornaleros.api';
import { datosDeJornalero, edicionDe, type EdicionDeJornalero } from './edicion-de-jornalero';

const SIN_REGISTROS: Jornalero[] = [];

const guardarJornalero = (edicion: EdicionDeJornalero) =>
  edicion.id
    ? apiJornaleros.actualizar(edicion.id, datosDeJornalero(edicion))
    : apiJornaleros.crear(datosDeJornalero(edicion));

/** La ventana de los jornaleros: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeJornaleros(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeJornalero>({ ...edicionDe(), abierta: false });

  function abrir(jornalero?: Jornalero): void {
    edicion.value = edicionDe(jornalero);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNuevo = edicion.value.id === null;
    if (!(await enviar(() => guardarJornalero(edicion.value)))) return;
    avisos.exito(esNuevo ? 'Jornalero registrado.' : 'Jornalero actualizado.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Los jornaleros de la empresa: listarlos, registrarlos y editarlos en una ventana. */
export function usarJornaleros() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiJornaleros.listar(), SIN_REGISTROS, 'No se pudieron cargar los jornaleros.');
  const ventana = usarVentanaDeJornaleros(cargar);

  const { eliminar } = usarEliminacion<Jornalero>({
    descripcion: (registro) => `al jornalero «${registro.nombre}»`,
    consecuencia: 'Si ya tiene labores registradas, el sistema no lo permitirá: inactívelo en su lugar.',
    hecho: 'Jornalero eliminado.',
    eliminar: (registro) => apiJornaleros.eliminar(registro.id),
    recargar: cargar,
  });
  const intercambio = usarIntercambio(apiJornaleros.intercambio, cargar);

  return { registros, cargando, cargar, intercambio, eliminar, ...ventana };
}
