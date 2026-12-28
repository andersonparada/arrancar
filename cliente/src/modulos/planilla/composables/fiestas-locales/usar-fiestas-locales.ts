import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiFiestasLocales, type FiestaLocal, type LocalidadParaFiesta } from '../../servicios/fiestas-locales.api';
import { ordenarFiestas } from './detalles-de-fiesta-local';
import {
  datosDeFiestaLocal,
  edicionDe,
  opcionesDeLocalidades,
  type EdicionDeFiestaLocal,
  avisoDeReemplazo,
} from './edicion-de-fiesta-local';

const SIN_FIESTAS: FiestaLocal[] = [];
const SIN_LOCALIDADES: LocalidadParaFiesta[] = [];

const guardarFiesta = (edicion: EdicionDeFiestaLocal) =>
  edicion.id
    ? apiFiestasLocales.actualizar(edicion.id, datosDeFiestaLocal(edicion))
    : apiFiestasLocales.crear(datosDeFiestaLocal(edicion));

/** La ventana de las fiestas: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeFiestas(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeFiestaLocal>({ ...edicionDe(), abierta: false });

  function abrir(fiesta?: FiestaLocal): void {
    edicion.value = edicionDe(fiesta);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNueva = edicion.value.id === null;
    if (!(await enviar(() => guardarFiesta(edicion.value)))) return;
    avisos.exito(esNueva ? 'Fiesta local registrada.' : 'Fiesta local actualizada.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Eliminar una fiesta: confirma con el nombre y la localidad, y deja que el servidor diga si no se puede. */
function usarEliminacion(cargar: () => Promise<void>) {
  const avisos = usarAvisos();

  async function eliminar(fiesta: FiestaLocal): Promise<void> {
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar fiesta local',
      mensaje: `¿Eliminar «${fiesta.nombre}» de ${fiesta.localidadNombre}? Las planillas que se calculen después ya no la pagarán como asueto. Si solo deja de celebrarse, es mejor inactivarla.`,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado) return;
    try {
      await apiFiestasLocales.eliminar(fiesta.id);
      avisos.exito('Fiesta local eliminada.');
      await cargar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo eliminar la fiesta local.');
    }
  }

  return { eliminar };
}

/** Las fiestas locales: listarlas, registrarlas, editarlas en una ventana, eliminarlas y llevarlas a Excel. */
export function usarFiestasLocales() {
  const sesion = usarSesion();
  const { datos, cargando, cargar } = usarCarga(
    () => apiFiestasLocales.listar(),
    SIN_FIESTAS,
    'No se pudieron cargar las fiestas locales.',
  );
  const { datos: localidades } = usarCarga(
    async () => (sesion.puede('empresas.localidades.ver') ? apiFiestasLocales.localidades() : SIN_LOCALIDADES),
    SIN_LOCALIDADES,
    'No se pudieron cargar las localidades.',
  );
  const ventana = usarVentanaDeFiestas(cargar);
  const opcionesDeLocalidad = computed(() => opcionesDeLocalidades(localidades.value, ventana.edicion.value));

  return {
    registros: computed(() => ordenarFiestas(datos.value)),
    cargando,
    intercambio: usarIntercambio(apiFiestasLocales.intercambio, cargar),
    opcionesDeLocalidad,
    puedeElegirLocalidad: computed(() => sesion.puede('empresas.localidades.ver')),
    aviso: computed(() => avisoDeReemplazo(ventana.edicion.value, datos.value)),
    ...usarEliminacion(cargar),
    ...ventana,
  };
}
