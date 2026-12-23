import { ref } from 'vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiSaldos } from '../../servicios/saldos.api';
import type { AjusteDeSaldo } from '../../servicios/tipos-de-saldos';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';

export const resumenDeAnularAjuste = (ajuste: AjusteDeSaldo): string =>
  `Se anula la diferencia de ${formatearMonto(ajuste.monto)}: la factura vuelve a deber ese monto.`;

export function usarAnularAjuste(alTerminar: () => Promise<unknown>) {
  const elegido = ref<AjusteDeSaldo | null>(null);
  const ventana = usarVentanaDeAccion<{ motivo: string }, void>({
    inicial: () => ({ motivo: '' }),
    validar: ({ motivo }): Record<string, string> =>
      motivo.trim() ? {} : { motivo: 'Escriba el motivo: queda registrado en la auditoría.' },
    enviar: ({ motivo }) => apiSaldos.anularAjuste(elegido.value!.id, motivo.trim()),
    exito: 'Diferencia anulada.',
    alTerminar,
  });
  const pedir = (ajuste: AjusteDeSaldo): void => {
    elegido.value = ajuste;
    ventana.abrir();
  };
  return { ...ventana, elegido, pedir };
}
