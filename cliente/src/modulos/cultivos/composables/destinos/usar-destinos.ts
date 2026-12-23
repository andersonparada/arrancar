import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarEliminacion } from '../usar-eliminacion';
import { apiDestinos, type Destino } from '../../servicios/destinos.api';
import { datosDeDestino, edicionDe, type EdicionDeDestino } from './edicion-de-destino';
import { usarAvisoDeGanado } from './usar-aviso-de-ganado';

const SIN_REGISTROS: Destino[] = [];

const guardarDestino = (edicion: EdicionDeDestino) =>
  edicion.id ? apiDestinos.actualizar(edicion.id, datosDeDestino(edicion)) : apiDestinos.crear(datosDeDestino(edicion));

/** La ventana de los destinos: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeDestinos(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeDestino>({ ...edicionDe(), abierta: false });

  function abrir(destino?: Destino): void {
    edicion.value = edicionDe(destino);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNuevo = edicion.value.id === null;
    if (!(await enviar(() => guardarDestino(edicion.value)))) return;
    avisos.exito(esNuevo ? 'Destino registrado.' : 'Destino actualizado.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Los destinos de la empresa: listarlos, registrarlos y editarlos en una ventana. */
export function usarDestinos() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiDestinos.listar(), SIN_REGISTROS, 'No se pudieron cargar los destinos.');
  const ventana = usarVentanaDeDestinos(cargar);
  usarAvisoDeGanado(cargar);

  const { eliminar } = usarEliminacion<Destino>({
    descripcion: (registro) => `el destino «${registro.nombre}»`,
    consecuencia: 'Si algún producto, plantación o ciclo lo usa, el sistema no lo permitirá: inactívelo en su lugar.',
    hecho: 'Destino eliminado.',
    eliminar: (registro) => apiDestinos.eliminar(registro.id),
    recargar: cargar,
  });
  const intercambio = usarIntercambio(apiDestinos.intercambio, cargar);

  return { registros, cargando, cargar, intercambio, eliminar, ...ventana };
}
