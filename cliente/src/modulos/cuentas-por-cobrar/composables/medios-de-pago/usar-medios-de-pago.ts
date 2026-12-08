import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiMediosDePago, type MedioDePago } from '../../servicios/medios-de-pago.api';
import { datosDeMedioDePago, edicionDe, type EdicionDeMedioDePago } from './edicion-de-medio-de-pago';

const SIN_REGISTROS: MedioDePago[] = [];

const guardarMedioDePago = (edicion: EdicionDeMedioDePago) =>
  edicion.id
    ? apiMediosDePago.actualizar(edicion.id, datosDeMedioDePago(edicion))
    : apiMediosDePago.crear(datosDeMedioDePago(edicion));

/** La ventana de los medios de pago: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeMediosDePago(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeMedioDePago>({ ...edicionDe(), abierta: false });

  function abrir(medioDePago?: MedioDePago): void {
    edicion.value = edicionDe(medioDePago);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNuevo = edicion.value.id === null;
    if (!(await enviar(() => guardarMedioDePago(edicion.value)))) return;
    avisos.exito(esNuevo ? 'Medio de pago registrado.' : 'Medio de pago actualizado.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Los medios de pago de la empresa: listarlos, registrarlos y editarlos en una ventana. */
export function usarMediosDePago() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiMediosDePago.listar(), SIN_REGISTROS, 'No se pudieron cargar los medios de pago.');
  const ventana = usarVentanaDeMediosDePago(cargar);

  const intercambio = usarIntercambio(apiMediosDePago.intercambio, cargar);

  return { registros, cargando, cargar, intercambio, ...ventana };
}
