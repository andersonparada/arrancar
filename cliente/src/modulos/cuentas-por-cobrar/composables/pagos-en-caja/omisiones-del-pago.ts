/** Lo que se pone solo en «Cobro en caja»: la caja, el efectivo y el abono a lo más viejo. */
import { watch, type Ref } from 'vue';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { OpcionesDePagoEnCaja } from '../../servicios/pagos-en-caja.api';
import { aplicarAlMasViejo } from '../cobros/edicion-de-cobro';
import type { EdicionDePago } from './edicion-de-pago';
import { repartoAutomatico } from './reparto-automatico';
import type { usarDeudaDelCliente } from './usar-datos-del-pago';

type Deuda = ReturnType<typeof usarDeudaDelCliente>;

type Turnos = OpcionesDePagoEnCaja['turnos'];

/** El ya elegido (un pago sin confirmar que se recuperó), el de la dirección o el único. */
function turnoPorOmision(turnos: Turnos, elegido: string | null, pedido: string | null): string | null {
  const con = (id: string | null) => turnos.find(({ turnoId }) => turnoId === id);
  const turno = con(elegido) ?? con(pedido) ?? (turnos.length === 1 ? turnos[0] : undefined);
  return turno?.turnoId ?? null;
}

/** El ya elegido o el efectivo. */
function medioPorOmision(medios: OpcionesDePagoEnCaja['medios'], elegido: string | null): string | null {
  const medio = medios.find(({ id }) => id === elegido) ?? medios.find((uno) => uno.medio === 'efectivo');
  return medio?.id ?? null;
}

/** Deja elegidos la caja y el medio: un toque menos en lo habitual. */
export function elegirPorOmision(
  edicion: Ref<EdicionDePago>,
  opciones: { datos: Ref<OpcionesDePagoEnCaja> },
  turnoPedido: string | null,
): void {
  watch(opciones.datos, ({ turnos, medios }) => {
    edicion.value.turnoId = turnoPorOmision(turnos, edicion.value.turnoId, turnoPedido);
    edicion.value.medioId = medioPorOmision(medios, edicion.value.medioId);
  });
}

export const paraRepartir = (deuda: Deuda) =>
  (deuda.deuda.value?.cargos ?? []).map(({ id, fecha, saldo }) => ({ id, fechaEmision: fecha, saldo }));

/**
 * Al escribir cuánto se recibió, se abona por omisión a lo más viejo; lo que el cajero cambia a mano se respeta, y lo ya
 * enviado (`congelado`) no se toca.
 */
export function repartirPorOmision(edicion: Ref<EdicionDePago>, deuda: Deuda, congelado: () => boolean): void {
  let anterior: Record<string, string> = {};
  watch(
    () => edicion.value.clienteId,
    () => (anterior = {}),
  );
  watch([() => edicion.value.monto, deuda.deuda], ([monto]) => {
    if (congelado()) return;
    const nuevo = aplicarAlMasViejo(paraRepartir(deuda), aCentavos(monto) ?? 0);
    const reparto = repartoAutomatico(edicion.value.aplicado, anterior, nuevo);
    if (!reparto) return;
    edicion.value.aplicado = reparto;
    anterior = reparto;
  });
}
