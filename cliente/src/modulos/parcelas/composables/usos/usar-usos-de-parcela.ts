import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { hoyEnIso } from '../mediciones/edicion-de-medicion';
import type { FichaDeParcela } from '../../servicios/parcelas.api';
import { apiUsos, type UsoDeLaParcela } from '../../servicios/usos.api';
import {
  avisosDelPeriodo,
  datosDeUso,
  mensajeDeEliminacionDeUso,
  nombreDelUso,
  usoNuevo,
  type EdicionDeUso,
} from './edicion-de-uso';

/** Lo que se le pide al operador para fijar el último día de un período. */
export interface CierreEnCurso {
  abierta: boolean;
  uso: UsoDeLaParcela | null;
  hasta: string;
}

const SIN_CIERRE: CierreEnCurso = { abierta: false, uso: null, hasta: '' };

/** La ventana del cambio de uso: abrirla y guardar; los avisos del servidor (INAB) se muestran sin bloquear. */
function usarCambioDeUso(parcelaId: string, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeUso>(usoNuevo(false));

  function abrir(): void {
    edicion.value = usoNuevo();
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const datos = datosDeUso(edicion.value);
    const respuesta: { ficha?: FichaDeParcela } = {};
    if (!(await enviar(async () => (respuesta.ficha = await apiUsos.abrir(parcelaId, datos))))) return;
    avisos.exito('Uso registrado.');
    for (const aviso of avisosDelPeriodo(respuesta.ficha?.usos ?? [], datos)) avisos.info(aviso);
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** La ventana para poner o corregir el último día de un período. */
function usarCierreDeUso(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const cierre = ref<CierreEnCurso>({ ...SIN_CIERRE });

  function pedirCierre(uso: UsoDeLaParcela): void {
    cierre.value = { abierta: true, uso, hasta: uso.hasta ?? hoyEnIso() };
    errores.value = {};
  }

  async function cerrar(): Promise<void> {
    const { uso, hasta } = cierre.value;
    if (!uso || !(await enviar(() => apiUsos.cerrar(uso.id, hasta)))) return;
    avisos.exito(`${nombreDelUso(uso)} termina el ${formatearFecha(hasta)}.`);
    cierre.value = { ...SIN_CIERRE };
    await recargar();
  }

  return { cierre, cerrandoEnviando: enviando, erroresDeCierre: errores, pedirCierre, cerrar };
}

/** Quitar un período cargado por error, con lo que va a pasar dicho antes. */
function usarEliminacionDeUso(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  return async function eliminar(uso: UsoDeLaParcela): Promise<void> {
    const periodo = `desde ${formatearFecha(uso.desde)}${uso.hasta ? ` hasta ${formatearFecha(uso.hasta)}` : ''}`;
    const mensaje = mensajeDeEliminacionDeUso(nombreDelUso(uso), periodo, uso.hasta === null);
    if (!(await avisos.confirmar({ mensaje, textoConfirmar: 'Quitar período', peligroso: true }))) return;
    if (!(await enviar(() => apiUsos.eliminar(uso.id)))) return;
    avisos.exito('Período quitado del historial.');
    await recargar();
  };
}

/** Cambiar, cerrar, quitar e importar los usos de la parcela de la ficha, volviendo a leer la ficha. */
export function usarUsosDeParcela(parcelaId: string, recargar: () => Promise<void>) {
  return {
    ...usarCambioDeUso(parcelaId, recargar),
    ...usarCierreDeUso(recargar),
    eliminar: usarEliminacionDeUso(recargar),
    intercambio: usarIntercambio(apiUsos.intercambio, recargar),
  };
}
