import { ref, type Ref } from 'vue';
import type { Ajuste } from '../../servicios/ajustes.api';
import { apiSoporteDeAjuste as api } from '../../servicios/soporte-de-ajuste.api';
import {
  datosDeFactura,
  erroresDeFactura,
  erroresSinFactura,
  facturaVacia,
  lineasFacturables,
  lineasSinFactura,
  pendientes,
  sinFacturaVacia,
} from './factura-del-faltante';
import { usarEnvioDelSoporte } from './usar-envio-del-soporte';

/** «Anotar factura»: abre con los faltantes pendientes ya elegidos, para anotar una factura de varios de una vez. */
export function usarAnotacionDeFactura(ajuste: Ref<Ajuste | null>) {
  const edicion = ref(facturaVacia());
  const envio = usarEnvioDelSoporte(ajuste, () => (edicion.value = facturaVacia()));

  function abrir(): void {
    if (!ajuste.value) return;
    envio.errores.value = {};
    edicion.value = { ...facturaVacia(), abierta: true, lineas: pendientes(lineasFacturables(ajuste.value)) };
  }

  const guardar = envio.guardarCon(
    () => erroresDeFactura(edicion.value, lineasFacturables(ajuste.value!)),
    () => [() => api.anotarFactura(ajuste.value!.id, datosDeFactura(edicion.value)), 'Factura guardada.'],
  );

  return { edicion, enviando: envio.enviando, errores: envio.errores, abrir, cerrar: envio.cerrar, guardar };
}

/** «No se factura»: con motivo, para una o varias líneas de las que el servidor admite. */
export function usarSinFactura(ajuste: Ref<Ajuste | null>) {
  const edicion = ref(sinFacturaVacia());
  const envio = usarEnvioDelSoporte(ajuste, () => (edicion.value = sinFacturaVacia()));

  function abrir(): void {
    if (!ajuste.value) return;
    envio.errores.value = {};
    edicion.value = { abierta: true, motivo: '', lineas: pendientes(lineasSinFactura(ajuste.value)) };
  }

  const guardar = envio.guardarCon(
    () => erroresSinFactura(edicion.value),
    () => {
      const datos = { lineas: edicion.value.lineas, motivo: edicion.value.motivo.trim() };
      return [() => api.noSeFactura(ajuste.value!.id, datos), 'Quedó indicado que no se factura.'];
    },
  );

  return { edicion, enviando: envio.enviando, errores: envio.errores, abrir, cerrar: envio.cerrar, guardar };
}
