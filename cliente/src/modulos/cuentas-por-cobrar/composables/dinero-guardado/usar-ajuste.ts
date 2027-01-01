import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiDineroGuardado } from '../../servicios/dinero-guardado.api';
import type { ConteoDeDinero } from '../../servicios/tipos-de-dinero-guardado';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import {
  edicionDeAjuste,
  erroresDeAjuste,
  preguntaDelAjuste,
  solicitudDeAjuste,
  type EdicionDeAjuste,
} from './edicion-de-ajuste';
import { usarPagoDesdeLasDeudas } from './paga-desde-las-deudas';

function usarVentanaDeAjuste(alTerminar: () => unknown) {
  const conteo = ref<ConteoDeDinero | null>(null);
  const ventana = usarVentanaDeAccion<EdicionDeAjuste, ConteoDeDinero>({
    inicial: () => edicionDeAjuste(conteo.value),
    enviar: (edicion) => apiDineroGuardado.ajustar(conteo.value!.id, solicitudDeAjuste(edicion)),
    exito: 'Diferencia explicada.',
    alTerminar,
  });
  const abrir = (elegido: ConteoDeDinero): void => {
    conteo.value = elegido;
    ventana.abrir();
  };
  return { ...ventana, conteo, abrir };
}

/** «Explicar la diferencia» de un conteo, con su pregunta antes de guardar. */
export function usarAjuste(alTerminar: () => unknown) {
  const avisos = usarAvisos();
  const { pagaDesdeLasDeudas } = usarPagoDesdeLasDeudas();
  const ventana = usarVentanaDeAjuste(alTerminar);

  async function guardar(): Promise<void> {
    const actual = ventana.conteo.value;
    if (!actual) return;
    ventana.errores.value = erroresDeAjuste(ventana.edicion.value, actual);
    if (Object.keys(ventana.errores.value).length > 0) return;
    const conDeudas = pagaDesdeLasDeudas();
    const { cierraSiNo, ...pregunta } = preguntaDelAjuste(ventana.edicion.value, actual, conDeudas);
    if (await avisos.confirmar(pregunta)) await ventana.guardar();
    else if (cierraSiNo) ventana.cerrar();
  }

  return { ...ventana, guardar };
}
