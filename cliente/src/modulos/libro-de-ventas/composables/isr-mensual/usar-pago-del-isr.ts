import { reactive, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { fechaDe } from '../documentos/edicion-de-documento';
import { apiIsrMensual } from '../../servicios/isr-mensual.api';
import { revisarAnulacionDelPago, revisarMarca } from './datos-del-isr';

/**
 * Marcar el mes como pagado: fecha de pago (hoy por omisión) y número de formulario opcional. Si otro usuario ya lo
 * había marcado, la pantalla se pone al día en cualquier caso.
 */
function usarMarcaDePagado(periodo: Ref<string>, recargar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const abierta = ref(false);
  const campos = reactive({ pagadoEn: '', numeroDeFormulario: '' });

  function abrir(): void {
    Object.assign(campos, { pagadoEn: fechaDe(new Date()), numeroDeFormulario: '' });
    errores.value = {};
    abierta.value = true;
  }

  async function guardar(): Promise<void> {
    const revision = revisarMarca(campos, fechaDe(new Date()));
    if ('errores' in revision) {
      errores.value = revision.errores;
      return;
    }
    if (await enviar(() => apiIsrMensual.marcarPagado(periodo.value, revision.marca))) {
      abierta.value = false;
      usarAvisos().exito(`ISR mensual marcado como pagado el ${formatearFecha(campos.pagadoEn)}.`);
    }
    await recargar();
  }

  return { abierta, campos, enviando, errores, abrir, guardar };
}

/** Quitar la marca de pagado (por error): pide el motivo y queda en la auditoría. */
function usarAnulacionDelPago(periodo: Ref<string>, recargar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const abierta = ref(false);
  const motivo = ref('');

  function abrir(): void {
    motivo.value = '';
    errores.value = {};
    abierta.value = true;
  }

  async function guardar(): Promise<void> {
    const revision = revisarAnulacionDelPago(motivo.value);
    if ('errores' in revision) {
      errores.value = revision.errores;
      return;
    }
    const bien = await enviar(() => apiIsrMensual.anularPago(periodo.value, revision.motivo));
    if (bien) {
      abierta.value = false;
      usarAvisos().exito('Se quitó la marca de pagado. El mes volvió a quedar pendiente.');
    }
    await recargar();
  }

  return { abierta, motivo, enviando, errores, abrir, guardar };
}

/** Las dos acciones sobre la marca de «mes pagado» del ISR mensual. */
export function usarPagoDelIsr(periodo: Ref<string>, recargar: () => Promise<void>) {
  return { marca: usarMarcaDePagado(periodo, recargar), anulacion: usarAnulacionDelPago(periodo, recargar) };
}
