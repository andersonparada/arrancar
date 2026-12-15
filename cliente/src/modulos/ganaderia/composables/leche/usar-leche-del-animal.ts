import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiAplicaciones } from '../../servicios/aplicaciones.api';
import {
  apiControlesLecheros,
  type ControlLechero,
  type DatosDeCorreccionDeControl,
} from '../../servicios/controles-lecheros.api';
import { claveNueva } from '../pesos/captura-de-manga';
import {
  controlCerrado,
  controlNuevo,
  controlParaCorregir,
  datosDeControl,
  erroresDeControl,
  type EdicionDeControl,
} from './edicion-de-control';
import { NOMBRES_DE_DESTINO_DE_CONTROL } from './textos-de-leche';
import { usarUnidadDeLeche } from './usar-unidad-de-leche';

const CODIGO_DE_LECHE_EN_RETIRO = 'leche_en_retiro';

/** Hasta cuándo la hembra está en retiro de leche; `null` si no lo está o si el usuario no ve Sanidad. */
async function retiroDeLeche(animalId: string): Promise<string | null> {
  if (!usarSesion().puede('ganaderia.sanidad.ver')) return null;
  const sanidad = await apiAplicaciones.sanidadDelAnimal(animalId);
  return sanidad.enRetiroDeLeche ? sanidad.retiroDeLecheHasta : null;
}

/** Pide registrar o corregir el control; el servidor decide si la leche en retiro se puede vender. */
function pedirControl(
  id: string | null,
  datos: DatosDeCorreccionDeControl,
  registro: { hembraId: string; clave: string },
) {
  if (id) return apiControlesLecheros.corregir(id, datos);
  const { hembraId, clave } = registro;
  return apiControlesLecheros.registrar({ ...datos, hembraId, jornadaId: null, claveDeCaptura: clave });
}

/**
 * Si el servidor rechaza vender leche en retiro y la persona tiene el permiso de forzar, la ventana pide el motivo.
 * Los demás ven el mensaje del servidor y eligen otro destino.
 */
function usarForzadoDeRetiro(edicion: Ref<EdicionDeControl>) {
  const sesion = usarSesion();
  const mensajeDeRetiro = ref('');

  /** Si ya había pedido el forzado, la ventana sigue abierta con el motivo; `pidio` lo dice tras el intento. */
  const pidio = ref(false);

  async function intentar(pedir: () => Promise<unknown>): Promise<void> {
    pidio.value = false;
    try {
      await pedir();
    } catch (error) {
      const esDeRetiro = error instanceof ErrorApi && error.codigo === CODIGO_DE_LECHE_EN_RETIRO;
      if (!esDeRetiro || !sesion.puede('ganaderia.retiros.forzar')) throw error;
      mensajeDeRetiro.value = error.message;
      edicion.value.pideForzar = true;
      pidio.value = true;
    }
  }

  return { mensajeDeRetiro, pidio, intentar };
}

/** La ventana del control: registrar o corregir. */
function usarVentanaDeControl(hembraId: string, recargar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeControl>(controlCerrado());
  const forzado = usarForzadoDeRetiro(edicion);
  const { unidad } = usarUnidadDeLeche();
  /** La misma clave para todos los intentos de guardar lo mismo: si la señal se cae, no se duplica. */
  let clave = claveNueva();
  function abrir(control?: ControlLechero): void {
    edicion.value = control ? controlParaCorregir(control, unidad.value) : controlNuevo();
    errores.value = {};
    forzado.mensajeDeRetiro.value = '';
    clave = claveNueva();
  }
  async function guardar(): Promise<void> {
    const datos = datosDeControl(edicion.value, unidad.value);
    if (!datos) return void (errores.value = erroresDeControl(edicion.value, unidad.value));
    const { id } = edicion.value;
    const pedir = () => pedirControl(id, datos, { hembraId, clave });
    if (!(await enviar(() => forzado.intentar(pedir))) || forzado.pidio.value) return;
    usarAvisos().exito(id ? 'Control corregido.' : 'Control registrado.');
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, mensajeDeRetiro: forzado.mensajeDeRetiro, abrir, guardar };
}

/** Eliminar un control anotado por error, después de decir cuál es. */
function usarEliminacionDeControl(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();
  const { mostrar } = usarUnidadDeLeche();

  async function eliminar(control: ControlLechero): Promise<void> {
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar control lechero',
      mensaje:
        `¿Eliminar el control del ${formatearFecha(control.fecha)} (${mostrar(control.litros)}, ` +
        `${NOMBRES_DE_DESTINO_DE_CONTROL[control.destino].toLowerCase()})? Es para uno anotado por error.`,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiControlesLecheros.eliminar(control.id)))) return;
    avisos.exito('Control eliminado.');
    await recargar();
  }

  return { eliminar };
}

/** La pestaña Leche de la ficha de una hembra: sus controles, su retiro de leche, y registrar o corregir. */
export function usarLecheDelAnimal(hembraId: string) {
  const sesion = usarSesion();
  const { datos, cargando, cargar } = usarCarga(
    async () => ({
      controles: sesion.puede('ganaderia.leche.ver') ? await apiControlesLecheros.listarDeLaHembra(hembraId) : [],
      retiroHasta: await retiroDeLeche(hembraId),
    }),
    { controles: [] as ControlLechero[], retiroHasta: null as string | null },
    'No se pudo cargar la leche de la hembra.',
  );

  return {
    controles: computed(() => datos.value.controles),
    retiroHasta: computed(() => datos.value.retiroHasta),
    controlPorVacaEncendido: computed(() => sesion.config<boolean>('ganaderia.leche.control_por_vaca', false)),
    cargando,
    ventana: usarVentanaDeControl(hembraId, cargar),
    ...usarEliminacionDeControl(cargar),
  };
}
