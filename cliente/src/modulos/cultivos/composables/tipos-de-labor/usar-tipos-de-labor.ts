import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarEliminacion } from '../usar-eliminacion';
import { apiTiposDeLabor, type TipoDeLabor } from '../../servicios/tipos-de-labor.api';
import { usarAvisoDeGanado } from '../destinos/usar-aviso-de-ganado';
import { datosDeTipoDeLabor, edicionDe, rubroPorActivar, type EdicionDeTipoDeLabor } from './edicion-de-tipo-de-labor';
import { usarActivacionDelRubro } from './usar-activacion-del-rubro';
import { usarReferenciasDeTipoDeLabor } from './referencias-de-tipo-de-labor';

const SIN_REGISTROS: TipoDeLabor[] = [];

const guardarTipoDeLabor = (edicion: EdicionDeTipoDeLabor) =>
  edicion.id
    ? apiTiposDeLabor.actualizar(edicion.id, datosDeTipoDeLabor(edicion))
    : apiTiposDeLabor.crear(datosDeTipoDeLabor(edicion));

/** La ventana de los tipos de labor: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeTiposDeLabor(cargar: () => Promise<void>) {
  const { referencias, rubros, recargarRubros } = usarReferenciasDeTipoDeLabor();
  const ofrecerRubro = usarActivacionDelRubro(recargarRubros);
  let estabaActiva = false;
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeTipoDeLabor>({ ...edicionDe(), abierta: false });

  function abrir(tipoDeLabor?: TipoDeLabor): void {
    edicion.value = edicionDe(tipoDeLabor);
    estabaActiva = tipoDeLabor?.activo ?? false;
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNuevo = edicion.value.id === null;
    if (!(await enviar(() => guardarTipoDeLabor(edicion.value)))) return;
    avisos.exito(esNuevo ? 'Tipo de labor registrado.' : 'Tipo de labor actualizado.');
    edicion.value.abierta = false;
    await cargar();
    await ofrecerRubro(rubroPorActivar(edicion.value, estabaActiva, rubros.value));
  }

  return { referencias, edicion, enviando, errores, abrir, guardar };
}

/** Los tipos de labor de la empresa: listarlos, registrarlos y editarlos en una ventana. */
export function usarTiposDeLabor() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiTiposDeLabor.listar(), SIN_REGISTROS, 'No se pudieron cargar los tipos de labor.');
  usarAvisoDeGanado(cargar);
  const ventana = usarVentanaDeTiposDeLabor(cargar);

  const { eliminar } = usarEliminacion<TipoDeLabor>({
    descripcion: (registro) => `el tipo de labor «${registro.nombre}»`,
    consecuencia: 'Si ya hay labores con él, el sistema no lo permitirá: inactívelo en su lugar.',
    hecho: 'Tipo de labor eliminado.',
    eliminar: (registro) => apiTiposDeLabor.eliminar(registro.id),
    recargar: cargar,
  });
  const intercambio = usarIntercambio(apiTiposDeLabor.intercambio, cargar);

  return { registros, cargando, cargar, intercambio, eliminar, ...ventana };
}
