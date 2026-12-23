import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';

const P = 'cuentas-por-cobrar';

/**
 * Qué se puede hacer con los saldos: el permiso y la función «cartera» encendida (las lecturas no la piden). El servidor
 * lo vuelve a comprobar; esto solo evita ofrecer lo que rechazaría.
 */
export function usarPermisosDeSaldos() {
  const sesion = usarSesion();
  const cartera = computed(() => sesion.config(`${P}.funciones.cartera`, false));
  const con = (permiso: string) => computed(() => cartera.value && sesion.puede(`${P}.${permiso}`));
  return {
    cartera,
    aplicar: con('cobros.aplicar'),
    cruzar: con('cobros.cruzar-clases'),
    devolver: con('devoluciones.crear'),
    anularDevolucion: con('devoluciones.anular'),
    anularCobro: con('cobros.anular'),
    ajustar: con('ajustes.crear'),
    anularAjuste: con('ajustes.anular'),
    /** Para ofrecer las facturas donde aplicar hace falta verlas. */
    verDocumentos: computed(() => sesion.puede(`${P}.documentos.ver`)),
    /** Lo que la empresa permite perdonar por documento, en centavos. */
    topeCentavos: computed(() => aCentavos(String(sesion.config(`${P}.ajustes.tope_diferencia_menor`, 1))) ?? 0),
  };
}
