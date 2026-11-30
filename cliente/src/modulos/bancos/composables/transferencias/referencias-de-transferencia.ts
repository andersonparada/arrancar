import { computed, type Ref } from 'vue';
import { opcionesDeRegistros } from '@/modulos/core/utilidades/edicion';
import type { CuentaBancaria } from '../../servicios/cuentas-bancarias.api';
import type { EdicionDeTransferencia } from './edicion-de-transferencia';
import { usarConceptoDeTransferencia } from './usar-concepto-de-transferencia';

const porNombre = (a: CuentaBancaria, b: CuentaBancaria): number => a.nombre.localeCompare(b.nombre, 'es');
const nombre = (cuentaBancaria: CuentaBancaria): string => cuentaBancaria.nombre;

/**
 * Las cuentas para elegir origen y destino (por nombre): el destino nunca ofrece la que ya se eligió como origen, así
 * no se puede transferir una cuenta a sí misma. Si una de las dos es una tarjeta, también el concepto de la pata de la
 * cuenta monetaria (`concepto`: pago o adelanto y su actividad en el flujo de efectivo).
 */
export function usarReferenciasDeTransferencia(
  cuentasBancarias: Ref<CuentaBancaria[]>,
  edicion: Ref<EdicionDeTransferencia>,
) {
  const { opciones, concepto } = usarConceptoDeTransferencia(cuentasBancarias, edicion);
  const referencias = computed(() => ({
    cuentaOrigenId: opcionesDeRegistros([...cuentasBancarias.value].sort(porNombre), nombre, true),
    cuentaDestinoId: opcionesDeRegistros(
      cuentasBancarias.value.filter((cuenta) => cuenta.id !== edicion.value.cuentaOrigenId).sort(porNombre),
      nombre,
      true,
    ),
    conceptoId: opciones.value,
  }));
  return { referencias, concepto };
}
