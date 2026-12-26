import { computed, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiRetenciones, type PagoDeRetencion } from '../../servicios/retenciones.api';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { usarAccionConVentana } from '../planillas/usar-accion-con-ventana';
import { usarAnulacionDePago } from '../pagos/usar-anulacion-de-pago';
import type { AvisoDePago } from '../../servicios/pagos.tipos';
import { avisosVisibles } from './detalles-del-pago';

export interface EdicionDeComprobante {
  abierta: boolean;
  numero: string;
  fecha: string;
}

export const erroresDelComprobante = (
  { numero, fecha }: EdicionDeComprobante,
  hoy: string,
): Record<string, string> => ({
  ...(numero.trim() ? {} : { numero: 'Escriba el número del recibo.' }),
  ...(fecha && fecha <= hoy ? {} : { fecha: 'Escriba la fecha del recibo; no puede ser futura.' }),
});

const CONSECUENCIAS = ['Lo pagado vuelve a quedar por entregar.', 'Si usó una liberación, vuelve a quedar disponible.'];

function usarComprobante(id: string, alTerminar: () => Promise<void>) {
  const accion = usarAccionConVentana({
    cerrada: (): EdicionDeComprobante => ({ abierta: false, numero: '', fecha: '' }),
    validar: (edicion) => erroresDelComprobante(edicion, fechaDeHoy()),
    enviar: ({ numero, fecha }) => apiRetenciones.anotarComprobante(id, { numero: numero.trim(), fecha }),
    exito: () => 'Comprobante anotado.',
    alTerminar,
  });
  const abrir = (pago: PagoDeRetencion) =>
    accion.abrir({ abierta: true, numero: pago.comprobanteNumero ?? '', fecha: pago.comprobanteFecha ?? fechaDeHoy() });
  return { ...accion, abrir };
}

/** Lo que el servidor avisa al anular solo viene en esa respuesta: se guarda, porque volver a pedir el pago no lo trae. */
function usarAnulacion(pagoId: string, cargar: () => Promise<void>) {
  const deLaAnulacion = ref<AvisoDePago[]>([]);
  const anulacion = usarAnulacionDePago({
    enviar: (cuerpo) => apiRetenciones.anular(pagoId, cuerpo),
    exito: 'Pago anulado: lo retenido vuelve a estar por entregar.',
    alTerminar: (anulado) => {
      deLaAnulacion.value = anulado.avisos;
      return cargar();
    },
  });
  return { anulacion, deLaAnulacion };
}

/** La ficha de un pago de lo retenido: verlo, anotar su comprobante y anularlo. */
export function usarFichaDePagoDeRetencion(pagoId: string) {
  const sesion = usarSesion();
  const conContabilidad = sesion.moduloActivo('contabilidad');
  const { datos, cargando, cargar } = usarCarga<PagoDeRetencion | null>(
    () => apiRetenciones.pago(pagoId),
    null,
    'No se pudo cargar el pago.',
  );
  const { anulacion, deLaAnulacion } = usarAnulacion(pagoId, cargar);
  const editable = computed(() => datos.value?.estado === 'vigente' && !datos.value.incompleto);
  const avisos = computed(() =>
    avisosVisibles([...deLaAnulacion.value, ...(datos.value?.avisos ?? [])], conContabilidad),
  );
  const comprobante = usarComprobante(pagoId, cargar);
  return { pago: datos, cargando, editable, avisos, anulacion, comprobante, consecuencias: CONSECUENCIAS };
}
