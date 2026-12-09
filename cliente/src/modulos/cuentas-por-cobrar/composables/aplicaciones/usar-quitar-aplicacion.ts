import { ref } from 'vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiAplicaciones, type AplicacionDeNota } from '../../servicios/aplicaciones.api';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';

/** Lo que va a pasar al quitar una aplicación, para leerlo antes de confirmar. */
export function resumenDeQuitar(aplicacion: AplicacionDeNota): string {
  return (
    `Se quita lo que ${aplicacion.abono} rebajó de ${aplicacion.cargo} (${formatearMonto(aplicacion.monto)}): ` +
    'la factura vuelve a deber ese monto y la nota recupera ese saldo libre.'
  );
}

/** Quitar una aplicación pide el motivo, que queda en la auditoría; al terminar se vuelve a leer la pantalla. */
export function usarQuitarAplicacion(alTerminar: () => Promise<unknown>) {
  const elegida = ref<AplicacionDeNota | null>(null);
  const ventana = usarVentanaDeAccion<{ motivo: string }, void>({
    inicial: () => ({ motivo: '' }),
    validar: ({ motivo }): Record<string, string> =>
      motivo.trim() ? {} : { motivo: 'Escriba el motivo: queda registrado en la auditoría.' },
    enviar: ({ motivo }) => apiAplicaciones.quitar(elegida.value!.id, motivo.trim()),
    exito: 'Aplicación quitada.',
    alTerminar,
  });
  const pedir = (aplicacion: AplicacionDeNota): void => {
    elegida.value = aplicacion;
    ventana.abrir();
  };
  return { ...ventana, elegida, pedir };
}
