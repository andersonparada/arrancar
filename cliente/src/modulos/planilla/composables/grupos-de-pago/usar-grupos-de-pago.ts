import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiGruposDePago, type GrupoDePago } from '../../servicios/grupos-de-pago.api';
import { datosDeGrupoDePago, edicionDe, type EdicionDeGrupoDePago } from './edicion-de-grupo-de-pago';

const SIN_REGISTROS: GrupoDePago[] = [];

const guardarGrupoDePago = (edicion: EdicionDeGrupoDePago) =>
  edicion.id
    ? apiGruposDePago.actualizar(edicion.id, datosDeGrupoDePago(edicion))
    : apiGruposDePago.crear(datosDeGrupoDePago(edicion));

/** La ventana de los grupos de pago: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeGruposDePago(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeGrupoDePago>({ ...edicionDe(), abierta: false });

  function abrir(grupoDePago?: GrupoDePago): void {
    edicion.value = edicionDe(grupoDePago);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNuevo = edicion.value.id === null;
    if (!(await enviar(() => guardarGrupoDePago(edicion.value)))) return;
    avisos.exito(esNuevo ? 'Grupo de pago registrado.' : 'Grupo de pago actualizado.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Los grupos de pago de la empresa: listarlos, registrarlos y editarlos en una ventana. */
export function usarGruposDePago() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiGruposDePago.listar(), SIN_REGISTROS, 'No se pudieron cargar los grupos de pago.');
  const ventana = usarVentanaDeGruposDePago(cargar);

  const intercambio = usarIntercambio(apiGruposDePago.intercambio, cargar);

  return { registros, cargando, cargar, intercambio, ...ventana };
}
