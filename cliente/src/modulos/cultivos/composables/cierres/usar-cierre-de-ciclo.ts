import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiCierres, type PropuestaDeCierre, type ResultadoDeCierre } from '../../servicios/cierres.api';
import type { Ciclo } from '../../servicios/ciclos.api';
import { hoyEnIso } from '../siembra/fechas';
import { faltaParaConfirmar } from './confirmacion-del-cierre';
import { cierreNuevo, solicitudDeCierre, type EdicionDeCierre } from './edicion-de-cierre';
import { usarPropuestaDeCierre } from './usar-propuesta-de-cierre';

/** Toma la fecha que el servidor sugiere cuando rechazó la pedida. */
function usarLaFechaSugerida(edicion: Ref<EdicionDeCierre>, propuesta: Ref<PropuestaDeCierre | null>): void {
  const sugerida = propuesta.value?.fechaSugerida;
  if (sugerida) Object.assign(edicion.value, { modo: 'otra', fecha: sugerida });
}

/** Confirmar el cierre: revisa lo que falta, lo manda y deja el resultado (con sus avisos) a la vista. */
function usarEnvioDelCierre(entrada: {
  ciclo: Ref<Ciclo | null>;
  edicion: Ref<EdicionDeCierre>;
  calculo: ReturnType<typeof usarPropuestaDeCierre>;
  recargar: () => Promise<void>;
}) {
  const { ciclo, edicion, calculo, recargar } = entrada;
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const resultado = ref<ResultadoDeCierre | null>(null);

  async function guardar(): Promise<void> {
    if (!ciclo.value) return;
    const falta = faltaParaConfirmar({
      ...{ edicion: edicion.value, propuesta: calculo.propuesta.value },
      ...{ calculadaPara: calculo.calculadaPara.value, ocupado: calculo.calculando.value },
    });
    if (falta) return void (errores.value = { general: falta });
    const { id, nombre } = ciclo.value;
    const solicitud = solicitudDeCierre(edicion.value);
    if (!(await enviar(async () => (resultado.value = await apiCierres.cerrar(id, solicitud))))) return;
    avisos.exito(`Ciclo «${nombre}» cerrado el ${formatearFecha(resultado.value?.cierre.fecha ?? '')}.`);
    await recargar();
  }
  return { resultado, enviando, errores, guardar };
}

/** Cerrar el ciclo que se está viendo: elegir fecha, revisar la propuesta y confirmar. */
function usarCierre(ciclo: Ref<Ciclo | null>, recargar: () => Promise<void>) {
  const edicion = ref<EdicionDeCierre>({ ...cierreNuevo(hoyEnIso()), abierta: false });
  const calculo = usarPropuestaDeCierre(ciclo, edicion);
  const envio = usarEnvioDelCierre({ ciclo, edicion, calculo, recargar });

  function abrir(): void {
    envio.errores.value = {};
    envio.resultado.value = null;
    calculo.propuesta.value = null;
    calculo.calculadaPara.value = null;
    calculo.pedido.value = null;
    calculo.falloDeLaPropuesta.value = '';
    edicion.value = cierreNuevo(hoyEnIso());
    calculo.pedirAlAbrir();
  }

  return {
    ...{ edicion, ...calculo, ...envio, abrir },
    usarFechaSugerida: () => usarLaFechaSugerida(edicion, calculo.propuesta),
    cerrar: () => (edicion.value.abierta = false),
  };
}

/** Lo escrito en la ventana de reabrir el ciclo. */
export interface EdicionDeReapertura {
  abierta: boolean;
  motivo: string;
}

/** Reabrir el ciclo cerrado con su motivo; la respuesta trae los avisos que el operador debe leer. */
function usarReapertura(ciclo: Ref<Ciclo | null>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeReapertura>({ abierta: false, motivo: '' });
  const resultado = ref<ResultadoDeCierre | null>(null);

  function abrir(): void {
    errores.value = {};
    resultado.value = null;
    edicion.value = { abierta: true, motivo: '' };
  }

  async function guardar(): Promise<void> {
    if (!ciclo.value) return;
    const { id, nombre } = ciclo.value;
    if (!(await enviar(async () => (resultado.value = await apiCierres.reabrir(id, edicion.value.motivo.trim())))))
      return;
    avisos.exito(`Ciclo «${nombre}» reabierto.`);
    await recargar();
  }

  return { edicion, resultado, enviando, errores, abrir, guardar, cerrar: () => (edicion.value.abierta = false) };
}

/** El cierre y la reapertura del ciclo que se está viendo; al salir bien recargan la ficha. */
export const usarAccionesDeCierre = (ciclo: Ref<Ciclo | null>, recargar: () => Promise<void>) => ({
  cierre: usarCierre(ciclo, recargar),
  reapertura: usarReapertura(ciclo, recargar),
});
