import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { quitarErrorAlCambiar, usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiChequesAnulados } from '../../servicios/cheques-anulados.api';
import type { ChequeAnulado, PagoSustitutoPosible } from '../../servicios/tipos-de-cheques-anulados';
import { fechaDeHoy } from '../dinero';
import {
  descarteVacio,
  erroresDeDescartar,
  montoDistinto,
  opcionesDePagosSustitutos,
  pedidoDeDescartar,
  resumenDeDescartar,
  type EdicionDeDescarte,
} from './edicion-de-decision';

/** Los débitos de Bancos que pudieron pagar la deuda del cheque abierto; se piden al elegir esa causa. */
function usarPagosSustitutos(edicion: () => EdicionDeDescarte) {
  const pagos = ref<PagoSustitutoPosible[]>([]);
  const cargando = ref(false);
  async function traer(cheque: ChequeAnulado | null): Promise<void> {
    pagos.value = [];
    if (!cheque) return;
    cargando.value = true;
    try {
      pagos.value = await apiChequesAnulados.pagosSustitutos(cheque.movimientoId);
    } catch (error) {
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudieron cargar los pagos de Bancos.');
    } finally {
      cargando.value = false;
    }
  }
  const elegido = computed(() => pagos.value.find((p) => p.movimientoId === edicion().movimientoDePagoId));
  return { pagos, cargando, traer, elegido, opciones: computed(() => opcionesDePagosSustitutos(pagos.value)) };
}

/** Envía el descarte con lo que pide su causa; antes revisa los campos y, si todo va bien, cierra y avisa. */
function usarEnvioDeDescartar(edicion: Ref<EdicionDeDescarte>, alTerminar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  for (const campo of ['causa', 'motivo', 'fecha', 'movimientoDePagoId', 'proveedorId', 'naturaleza'] as const)
    quitarErrorAlCambiar(errores, campo, () => edicion.value[campo]);

  async function confirmar(): Promise<void> {
    const invalidos = erroresDeDescartar(edicion.value, fechaDeHoy());
    if (Object.keys(invalidos).length) {
      errores.value = invalidos;
      return;
    }
    const id = edicion.value.cheque?.movimientoId ?? '';
    if (!(await enviar(() => apiChequesAnulados.descartar(id, pedidoDeDescartar(edicion.value))))) return;
    edicion.value.abierta = false;
    usarAvisos().exito('Deuda descartada: el cheque salió de la bandeja de pendientes.');
    await alTerminar();
  }
  return { enviando, errores, confirmar };
}

/** La ventana de descartar la deuda: la causa decide qué se pide; antes de enviar dice lo que va a pasar. */
export function usarVentanaDeDescartar(alTerminar: () => Promise<void>, alAbrir: () => Promise<void>) {
  const edicion = ref<EdicionDeDescarte>(descarteVacio());
  const sustitutos = usarPagosSustitutos(() => edicion.value);
  const envio = usarEnvioDeDescartar(edicion, alTerminar);
  watch(
    () => [edicion.value.causa, edicion.value.medio, edicion.value.abierta] as const,
    ([causa, medio, abierta]) => {
      if (abierta && causa === 'ya_pagada' && medio === 'cuenta_bancaria') void sustitutos.traer(edicion.value.cheque);
    },
  );

  async function abrir(cheque: ChequeAnulado): Promise<void> {
    edicion.value = { ...descarteVacio(), abierta: true, cheque };
    envio.errores.value = {};
    await alAbrir();
  }
  const cerrar = (): void => {
    edicion.value.abierta = false;
  };
  const resumen = computed(() => (edicion.value.causa ? resumenDeDescartar(edicion.value) : ''));
  const hayMontoDistinto = computed(() => montoDistinto(sustitutos.elegido.value, edicion.value.cheque));
  return { edicion, ...envio, sustitutos, resumen, hayMontoDistinto, abrir, cerrar };
}
