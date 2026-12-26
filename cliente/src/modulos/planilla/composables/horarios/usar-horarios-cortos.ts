import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiHorariosCortos, type HorarioCorto, type HorariosCortos } from '../../servicios/horarios-cortos.api';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import * as textos from './textos-del-horario';

const VACIO: HorariosCortos = { hoy: '', rigen: [], horarios: [] };

/** Fijar un horario nuevo en la ventana. */
function usarAlta(cuadrillaId: string | null, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<textos.EdicionDeHorario | null>(null);

  async function guardar(): Promise<void> {
    if (!edicion.value) return;
    const solicitud = textos.aSolicitud(edicion.value, cuadrillaId);
    let anotados = 0;
    if (!(await enviar(async () => (anotados = (await apiHorariosCortos.definir(solicitud)).diasAnotados)))) return;
    edicion.value = null;
    avisos.exito('Horario guardado.');
    const aviso = textos.avisoDeAnotados(anotados);
    if (aviso) avisos.info(aviso);
    await recargar();
  }

  return {
    edicion,
    errores,
    enviando,
    guardar,
    abrir: () => (edicion.value = textos.horarioNuevo(fechaDeHoy())),
    cerrar: () => (edicion.value = null),
  };
}

/** Anular pide el motivo en su propia ventana. */
function usarBaja(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const elegido = ref<HorarioCorto | null>(null);
  const motivo = ref('');

  async function anular(): Promise<void> {
    if (!elegido.value) return;
    const { id } = elegido.value;
    if (!(await enviar(() => apiHorariosCortos.anular(id, motivo.value)))) return;
    elegido.value = null;
    avisos.exito('Horario anulado. Los días ya anotados no cambian.');
    await recargar();
  }

  return {
    elegido,
    motivo,
    errores,
    enviando,
    anular,
    abrir: (horario: HorarioCorto) => ((motivo.value = ''), (elegido.value = horario)),
    cerrar: () => (elegido.value = null),
  };
}

/** El horario corto de la empresa (sin cuadrilla) o el de una cuadrilla. */
export function usarHorariosCortos(cuadrillaId: string | null) {
  const { datos, cargando, cargar } = usarCarga<HorariosCortos>(
    () => apiHorariosCortos.consultar(cuadrillaId),
    VACIO,
    'No se pudo cargar el horario.',
  );
  const sesion = usarSesion();
  return {
    cargando,
    lineas: computed(() => textos.lineasDeLoQueRige(datos.value, cuadrillaId !== null)),
    propios: computed(() => textos.propiosVigentes(datos.value, cuadrillaId)),
    puedeFijar: sesion.puede('planilla.horarios-cortos.crear'),
    puedeAnular: sesion.puede('planilla.horarios-cortos.anular'),
    alta: usarAlta(cuadrillaId, cargar),
    baja: usarBaja(cargar),
  };
}
