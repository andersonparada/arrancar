import { computed, ref } from 'vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiSaldosIniciales } from '../../servicios/saldos-iniciales.api';
import type { SaldoInicial } from '../../servicios/tipos-de-saldos-iniciales';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import { tituloDeSaldoInicial } from './edicion-de-saldo-inicial';

/** La ventana que pide el motivo para eliminar un saldo inicial y dice qué se va a quitar. */
export function usarEliminarSaldo(alTerminar: () => Promise<unknown>) {
  const elegido = ref<SaldoInicial | null>(null);
  const ventana = usarVentanaDeAccion<{ motivo: string }, unknown>({
    inicial: () => ({ motivo: '' }),
    validar: ({ motivo }): Record<string, string> =>
      motivo.trim() ? {} : { motivo: 'Escriba el motivo: queda registrado en la auditoría.' },
    enviar: ({ motivo }) => apiSaldosIniciales.eliminar(elegido.value!.id, motivo.trim()),
    exito: 'Saldo inicial eliminado.',
    alTerminar,
  });
  const resumen = computed(() => {
    const saldo = elegido.value;
    if (!saldo) return '';
    return `Se elimina ${tituloDeSaldoInicial(saldo)} de ${saldo.clienteNombre} por ${formatearMonto(saldo.saldoPendiente)}. No contará en ningún reporte.`;
  });
  function pedir(saldo: SaldoInicial): void {
    elegido.value = saldo;
    ventana.abrir();
  }
  return { ...ventana, resumen, pedir };
}
