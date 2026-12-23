import { ref } from 'vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiCobros } from '../../servicios/cobros.api';
import type { CobroConDetalle, RetencionDeFicha } from '../../servicios/tipos-de-cobros';
import { textoDeLoQueAmpara } from '../cobros/recibo-de-cobro';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';

/** Si las retenciones del recibo se pueden quitar: nunca de uno anulado ni la última de uno de solo retenciones. */
export function retencionesQuitables(cobro: Pick<CobroConDetalle, 'estado' | 'forma' | 'retenciones'>): boolean {
  if (cobro.estado === 'anulado') return false;
  return cobro.forma !== 'solo_retenciones' || cobro.retenciones.filter(({ vigente }) => vigente).length > 1;
}

/** Lo que pasa al quitar una retención; con constancia, antes avisa que el cliente ya la descontó. */
export function resumenDeQuitarRetencion(retencion: RetencionDeFicha): string {
  const monto = formatearMonto(retencion.monto);
  const constancia = retencion.constancia
    ? `El cliente ya le retuvo ${monto} con la constancia ${retencion.constancia}. Si le cobra ese monto, se lo estaría cobrando dos veces. `
    : '';
  return (
    `${constancia}${textoDeLoQueAmpara(retencion)} vuelve a deber ${monto} desde hoy y la retención queda ` +
    'pendiente. Si el cliente no le va a retener, anúlela en las retenciones recibidas.'
  );
}

export function usarQuitarRetencion(alTerminar: () => Promise<unknown>) {
  const elegida = ref<RetencionDeFicha | null>(null);
  const avisos = ref<string[]>([]);
  const ventana = usarVentanaDeAccion<{ motivo: string }, CobroConDetalle>({
    inicial: () => ({ motivo: '' }),
    validar: ({ motivo }): Record<string, string> =>
      motivo.trim() ? {} : { motivo: 'Escriba el motivo: queda registrado en la auditoría.' },
    enviar: ({ motivo }) => apiCobros.quitarRetencion(elegida.value!.id, motivo.trim()),
    exito: 'Retención quitada: la factura vuelve a deber ese monto.',
    alTerminar: (respuesta) => {
      avisos.value = respuesta.avisos;
      return alTerminar();
    },
  });
  const pedir = (retencionId: string, retenciones: readonly RetencionDeFicha[]): void => {
    elegida.value = retenciones.find(({ id }) => id === retencionId) ?? null;
    if (elegida.value) ventana.abrir();
  };
  return { ...ventana, avisos, elegida, pedir };
}
