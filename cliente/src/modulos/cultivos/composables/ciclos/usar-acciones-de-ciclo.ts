import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiCiclos, type Ciclo } from '../../servicios/ciclos.api';
import { hoyEnIso } from '../siembra/fechas';

/** Lo escrito en la ventana de registrar la siembra. */
export interface EdicionDeSiembra {
  abierta: boolean;
  fecha: string;
}

/** Lo escrito en la ventana de anular el ciclo. */
export interface EdicionDeAnulacion {
  abierta: boolean;
  motivo: string;
}

/** Lo que se le dice al operador antes de anular: qué pasa con el ciclo y con lo registrado en él. */
export const RESUMEN_DE_ANULACION =
  'El ciclo queda anulado y ya no se puede registrar nada en él. No se borra: sigue en el historial con su motivo.';

/** Registrar la siembra del ciclo que se está viendo; al salir bien recarga la ficha. */
function usarSiembra(ciclo: Ref<Ciclo | null>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeSiembra>({ abierta: false, fecha: '' });

  function abrir(): void {
    errores.value = {};
    edicion.value = { abierta: true, fecha: ciclo.value?.fechaDeSiembraPlaneada ?? hoyEnIso() };
  }

  async function guardar(): Promise<void> {
    if (!ciclo.value) return;
    const { id, nombre } = ciclo.value;
    if (!(await enviar(() => apiCiclos.sembrar(id, edicion.value.fecha)))) return;
    avisos.exito(`Siembra de «${nombre}» registrada el ${formatearFecha(edicion.value.fecha)}.`);
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Anular el ciclo que se está viendo con su motivo; al salir bien recarga la ficha. */
function usarAnulacion(ciclo: Ref<Ciclo | null>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAnulacion>({ abierta: false, motivo: '' });

  function abrir(): void {
    errores.value = {};
    edicion.value = { abierta: true, motivo: '' };
  }

  async function guardar(): Promise<void> {
    if (!ciclo.value) return;
    const { id, nombre } = ciclo.value;
    if (!(await enviar(() => apiCiclos.anular(id, edicion.value.motivo.trim())))) return;
    avisos.exito(`Ciclo «${nombre}» anulado.`);
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** La siembra y la anulación del ciclo que se está viendo. */
export const usarAccionesDeCiclo = (ciclo: Ref<Ciclo | null>, recargar: () => Promise<void>) => ({
  siembra: usarSiembra(ciclo, recargar),
  anulacion: usarAnulacion(ciclo, recargar),
});
