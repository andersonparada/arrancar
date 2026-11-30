import { computed, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { liberarReservados } from '../conceptos/opciones-de-concepto';
import { usarCatalogoDeConceptos } from '../conceptos/usar-catalogo-de-conceptos';
import type { CuentaBancaria } from '../../servicios/cuentas-bancarias.api';
import {
  actividadDelConcepto,
  conceptoPropuesto,
  conceptoVigenteDeTransferencia,
  movimientoDeTarjeta,
  opcionesDeConceptoDeTransferencia,
} from './concepto-de-transferencia';
import type { EdicionDeTransferencia } from './edicion-de-transferencia';

/** Pago o adelanto según el tipo de las dos cuentas elegidas; `null` si el concepto no aplica. */
function movimientoDeCuentas(cuentas: CuentaBancaria[], elegidas: EdicionDeTransferencia) {
  const tipoDe = (id: string | null) => cuentas.find((cuenta) => cuenta.id === id)?.tipo ?? null;
  return movimientoDeTarjeta(tipoDe(elegidas.cuentaOrigenId), tipoDe(elegidas.cuentaDestinoId));
}

/**
 * El concepto de la pata de la cuenta monetaria cuando una de las dos cuentas es una tarjeta (§4.5): sus opciones, la
 * actividad del flujo de efectivo del elegido y el propuesto como valor inicial. Sin tarjeta, no hay concepto.
 */
export function usarConceptoDeTransferencia(
  cuentasBancarias: Ref<CuentaBancaria[]>,
  edicion: Ref<EdicionDeTransferencia>,
) {
  const sesion = usarSesion();
  const { conceptos: catalogo } = usarCatalogoDeConceptos();
  const conceptos = computed(() => liberarReservados(catalogo.value, sesion.moduloActivo));
  const movimiento = computed(() => movimientoDeCuentas(cuentasBancarias.value, edicion.value));
  const opciones = computed(() =>
    movimiento.value ? opcionesDeConceptoDeTransferencia(conceptos.value, movimiento.value) : [],
  );

  watch([movimiento, opciones], () => {
    const tipo = movimiento.value;
    const propuesto = tipo ? conceptoPropuesto(conceptos.value, tipo) : null;
    const vigente = conceptoVigenteDeTransferencia(opciones.value, edicion.value.conceptoId, propuesto);
    edicion.value.conceptoId = tipo ? vigente : null;
  });

  const concepto = computed(() => ({
    movimiento: movimiento.value,
    actividad: actividadDelConcepto(conceptos.value, edicion.value.conceptoId),
  }));
  return { opciones, concepto };
}
