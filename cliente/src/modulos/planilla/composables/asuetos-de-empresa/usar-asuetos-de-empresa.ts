import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import {
  apiAsuetosDeEmpresa,
  type AsuetoDeEmpresa,
  type LocalidadParaAsueto,
} from '../../servicios/asuetos-de-empresa.api';
import { TEXTO_TODAS_LAS_LOCALIDADES, ordenarAsuetos } from './detalles-de-asueto-de-empresa';
import {
  datosDeAsuetoDeEmpresa,
  edicionDe,
  opcionesDeLocalidades,
  type EdicionDeAsuetoDeEmpresa,
} from './edicion-de-asueto-de-empresa';

const SIN_ASUETOS: AsuetoDeEmpresa[] = [];
const SIN_LOCALIDADES: LocalidadParaAsueto[] = [];

/** La ventana de los asuetos: abrirla y guardar lo escrito; los avisos del servidor (condición adquirida) se muestran completos. */
function usarVentanaDeAsuetos(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAsuetoDeEmpresa>({ ...edicionDe(), abierta: false });

  function abrir(asueto?: AsuetoDeEmpresa): void {
    edicion.value = edicionDe(asueto);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const { id } = edicion.value;
    const datos = datosDeAsuetoDeEmpresa(edicion.value);
    let avisosDelServidor: string[] = [];
    const guardado = await enviar(async () => {
      const respuesta = id ? await apiAsuetosDeEmpresa.actualizar(id, datos) : await apiAsuetosDeEmpresa.crear(datos);
      avisosDelServidor = respuesta.avisos ?? [];
    });
    if (!guardado) return;
    avisos.exito(id ? 'Asueto actualizado.' : 'Asueto registrado.');
    avisosDelServidor.forEach((aviso) => avisos.info(aviso));
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Eliminar un asueto: confirma con el nombre y la localidad, y deja que el servidor diga si no se puede. */
function usarEliminacion(cargar: () => Promise<void>) {
  const avisos = usarAvisos();

  async function eliminar(asueto: AsuetoDeEmpresa): Promise<void> {
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar asueto de la empresa',
      mensaje: `¿Eliminar «${asueto.nombre}» (${asueto.localidadNombre ?? TEXTO_TODAS_LAS_LOCALIDADES})? Las planillas que se calculen después ya no lo pagarán como asueto. Si solo deja de concederse, es mejor inactivarlo.`,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado) return;
    try {
      await apiAsuetosDeEmpresa.eliminar(asueto.id);
      avisos.exito('Asueto eliminado.');
      await cargar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo eliminar el asueto.');
    }
  }

  return { eliminar };
}

/** Los asuetos de la empresa: listarlos, registrarlos, editarlos en una ventana, eliminarlos y llevarlos a Excel. */
export function usarAsuetosDeEmpresa() {
  const sesion = usarSesion();
  const { datos, cargando, cargar } = usarCarga(
    () => apiAsuetosDeEmpresa.listar(),
    SIN_ASUETOS,
    'No se pudieron cargar los asuetos de la empresa.',
  );
  const { datos: localidades } = usarCarga(
    async () => (sesion.puede('empresas.localidades.ver') ? apiAsuetosDeEmpresa.localidades() : SIN_LOCALIDADES),
    SIN_LOCALIDADES,
    'No se pudieron cargar las localidades.',
  );
  const ventana = usarVentanaDeAsuetos(cargar);
  const opcionesDeLocalidad = computed(() => opcionesDeLocalidades(localidades.value, ventana.edicion.value));

  return {
    registros: computed(() => ordenarAsuetos(datos.value)),
    cargando,
    intercambio: usarIntercambio(apiAsuetosDeEmpresa.intercambio, cargar),
    opcionesDeLocalidad,
    puedeElegirLocalidad: computed(() => sesion.puede('empresas.localidades.ver')),
    ...usarEliminacion(cargar),
    ...ventana,
  };
}
