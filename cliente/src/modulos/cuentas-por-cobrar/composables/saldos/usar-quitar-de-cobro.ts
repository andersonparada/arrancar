import { ref } from 'vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiSaldos } from '../../servicios/saldos.api';
import type { LineaDeCobro } from '../../servicios/tipos-de-cobros';
import { textoDeLoQueAmpara } from '../cobros/recibo-de-cobro';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';

/** Lo que pasa al quitar lo que un recibo pagó de una factura. */
export function resumenDeQuitarDelCobro(linea: LineaDeCobro): string {
  return (
    `Se quita lo que este recibo pagó (${formatearMonto(linea.monto)}) de ${textoDeLoQueAmpara(linea)}: la factura vuelve a ` +
    'deber ese monto y el dinero queda a favor del cliente. Las diferencias menores que este recibo le perdonó se anulan.'
  );
}

export function usarQuitarDeCobro(alTerminar: () => Promise<unknown>) {
  const elegida = ref<LineaDeCobro | null>(null);
  const ventana = usarVentanaDeAccion<{ motivo: string }, void>({
    inicial: () => ({ motivo: '' }),
    validar: ({ motivo }): Record<string, string> =>
      motivo.trim() ? {} : { motivo: 'Escriba el motivo: queda registrado en la auditoría.' },
    enviar: ({ motivo }) => apiSaldos.quitarAplicacionDeCobro(elegida.value!.id, motivo.trim()),
    exito: 'Aplicación quitada: el dinero queda a favor del cliente.',
    alTerminar,
  });
  const pedir = (linea: LineaDeCobro): void => {
    elegida.value = linea;
    ventana.abrir();
  };
  return { ...ventana, elegida, pedir };
}
