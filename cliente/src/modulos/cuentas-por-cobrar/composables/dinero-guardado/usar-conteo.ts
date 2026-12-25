import { computed } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiDineroGuardado } from '../../servicios/dinero-guardado.api';
import type { ConteoGuardado } from '../../servicios/tipos-de-dinero-guardado';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import {
  centavosContados,
  edicionDeConteo,
  erroresDeConteo,
  solicitudDeConteo,
  type EdicionDeConteo,
} from './edicion-de-conteo';

function usarVentanaDeConteo(alTerminar: () => unknown) {
  let clave: string = crypto.randomUUID();
  const ventana = usarVentanaDeAccion<EdicionDeConteo, ConteoGuardado>({
    inicial: edicionDeConteo,
    validar: erroresDeConteo,
    enviar: (edicion) => apiDineroGuardado.contar(solicitudDeConteo(edicion, clave)),
    exito: (conteo) => `Conteo guardado: ${formatearFechaHora(conteo.contadoEn)}.`,
    alTerminar,
  });
  const abrir = (): void => {
    clave = crypto.randomUUID();
    ventana.abrir();
  };
  return { ...ventana, abrir };
}

/** «Contar el dinero», a ciegas: se confirma lo contado y la respuesta nunca dice si cuadró. */
export function usarConteo(alTerminar: () => unknown) {
  const avisos = usarAvisos();
  const ventana = usarVentanaDeConteo(alTerminar);
  const total = computed(() => formatearMonto(centavosATexto(centavosContados(ventana.edicion.value))));

  async function guardar(): Promise<void> {
    ventana.errores.value = erroresDeConteo(ventana.edicion.value);
    if (Object.keys(ventana.errores.value).length > 0) return;
    const aceptado = await avisos.confirmar({
      titulo: 'Guardar el conteo',
      mensaje: `Usted contó ${total.value}.\nUn conteo no se corrige: si se equivoca, habrá que contar otra vez.`,
      textoConfirmar: 'Guardar el conteo',
    });
    if (aceptado) await ventana.guardar();
  }

  return { ...ventana, total, guardar };
}
