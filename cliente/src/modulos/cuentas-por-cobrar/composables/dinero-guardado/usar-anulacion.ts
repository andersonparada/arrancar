import { ref } from 'vue';
import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiDineroGuardado } from '../../servicios/dinero-guardado.api';
import type { AjusteDeConteo, ConteoDeDinero, SalidaDeDinero } from '../../servicios/tipos-de-dinero-guardado';
import { NOMBRES_DE_AJUSTE, VENTANAS_DEL_DINERO } from '../../textos-de-dinero-guardado';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';

interface Anulacion {
  titulo: string;
  resumen: string;
  exito: string;
  enviar: (motivo: string) => Promise<unknown>;
}

export const anulacionDeSalida = ({ id, numero, efectivo }: SalidaDeDinero): Anulacion => ({
  titulo: VENTANAS_DEL_DINERO.anularSalida,
  resumen: `Se anula la salida ${numero} de ${formatearMonto(efectivo)}. Ese dinero vuelve a contar como guardado con fecha de hoy. La salida no se borra.`,
  exito: 'Salida anulada.',
  enviar: (motivo) => apiDineroGuardado.anularSalida(id, motivo),
});

export const anulacionDeAjuste = (ajuste: AjusteDeConteo, conteo: ConteoDeDinero): Anulacion => ({
  titulo: VENTANAS_DEL_DINERO.anularAjuste,
  resumen: `Se anula «${NOMBRES_DE_AJUSTE[ajuste.tipo]}» de ${formatearMonto(ajuste.monto)}, del conteo del ${formatearFechaHora(conteo.contadoEn)}. Para explicar la diferencia otra vez habrá que contar de nuevo.`,
  exito: 'Ajuste anulado.',
  enviar: (motivo) => apiDineroGuardado.anularAjuste(ajuste.id, motivo),
});

/** La ventana del motivo, para anular una salida o un ajuste. */
export function usarAnulacion(alTerminar: () => unknown) {
  const pedida = ref<Anulacion | null>(null);
  const ventana = usarVentanaDeAccion<{ motivo: string }, unknown>({
    inicial: () => ({ motivo: '' }),
    validar: ({ motivo }): Record<string, string> => (motivo.trim() ? {} : { motivo: 'Escriba por qué se anula.' }),
    enviar: ({ motivo }) => pedida.value!.enviar(motivo.trim()),
    exito: () => pedida.value!.exito,
    alTerminar,
  });
  return {
    ...ventana,
    pedida,
    pedir: (anulacion: Anulacion): void => {
      pedida.value = anulacion;
      ventana.abrir();
    },
  };
}
