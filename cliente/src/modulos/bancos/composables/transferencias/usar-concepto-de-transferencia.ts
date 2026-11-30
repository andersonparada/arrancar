import { computed, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { Concepto } from '../../servicios/conceptos.api';
import { usarConceptosBajoDemanda } from './usar-conceptos-bajo-demanda';
import type { CuentaBancaria } from '../../servicios/cuentas-bancarias.api';
import {
  actividadDelConcepto,
  conceptoPropuesto,
  conceptoVigenteDeTransferencia,
  debeCargarConceptos,
  type MovimientoDeTarjeta,
  movimientoDeTarjeta,
  nombreDelPropuesto,
  opcionesDeConceptoDeTransferencia,
} from './concepto-de-transferencia';
import type { EdicionDeTransferencia } from './edicion-de-transferencia';

/** Pago o adelanto según el tipo de las dos cuentas elegidas; `null` si el concepto no aplica. */
function movimientoDeCuentas(cuentas: CuentaBancaria[], elegidas: EdicionDeTransferencia) {
  const tipoDe = (id: string | null) => cuentas.find((cuenta) => cuenta.id === id)?.tipo ?? null;
  return movimientoDeTarjeta(tipoDe(elegidas.cuentaOrigenId), tipoDe(elegidas.cuentaDestinoId));
}

/** Deja en la edición el concepto elegido si sigue valiendo; si no, el propuesto (ninguno sin tarjeta). */
function fijarConceptoVigente(
  edicion: EdicionDeTransferencia,
  catalogo: { tipo: MovimientoDeTarjeta | null; conceptos: Concepto[]; opciones: OpcionDeRegistro[] },
): void {
  const { tipo, conceptos, opciones } = catalogo;
  const propuesto = tipo ? conceptoPropuesto(conceptos, tipo) : null;
  const vigente = conceptoVigenteDeTransferencia(opciones, edicion.conceptoId, propuesto);
  edicion.conceptoId = tipo ? vigente : null;
}

/** Mantiene en la edición el concepto vigente cada vez que cambian la tarjeta o las opciones (solo si puede elegir). */
function usarConceptoVigente(
  edicion: Ref<EdicionDeTransferencia>,
  de: {
    movimiento: Ref<MovimientoDeTarjeta | null>;
    conceptos: Ref<Concepto[]>;
    opciones: Ref<OpcionDeRegistro[]>;
    puedeElegir: Ref<boolean>;
  },
): void {
  watch([de.movimiento, de.opciones], () => {
    if (!de.puedeElegir.value) return;
    const tipo = de.movimiento.value;
    fijarConceptoVigente(edicion.value, { tipo, conceptos: de.conceptos.value, opciones: de.opciones.value });
  });
}

/** Lo que la ventana muestra del concepto: pago o adelanto, su actividad y, sin permiso de elegir, el propuesto. */
function descripcionDelConcepto(datos: {
  movimiento: MovimientoDeTarjeta | null;
  conceptos: Concepto[];
  elegible: boolean;
  elegido: string | null;
}) {
  const { movimiento, conceptos, elegible, elegido } = datos;
  return {
    movimiento,
    elegible,
    propuesto: movimiento ? nombreDelPropuesto(movimiento) : null,
    actividad: actividadDelConcepto(conceptos, elegido),
  };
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
  const movimiento = computed(() => movimientoDeCuentas(cuentasBancarias.value, edicion.value));
  const puedeElegir = computed(() => sesion.puede('bancos.conceptos.ver'));
  const conceptos = usarConceptosBajoDemanda(() =>
    debeCargarConceptos(edicion.value.abierta, movimiento.value, puedeElegir.value),
  );
  const opciones = computed(() =>
    movimiento.value ? opcionesDeConceptoDeTransferencia(conceptos.value, movimiento.value) : [],
  );

  usarConceptoVigente(edicion, { movimiento, conceptos, opciones, puedeElegir });

  const concepto = computed(() =>
    descripcionDelConcepto({
      movimiento: movimiento.value,
      conceptos: conceptos.value,
      elegible: puedeElegir.value,
      elegido: edicion.value.conceptoId,
    }),
  );
  return { opciones, concepto };
}
