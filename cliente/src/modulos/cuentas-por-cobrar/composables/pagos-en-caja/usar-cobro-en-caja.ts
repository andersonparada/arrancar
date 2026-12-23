import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { ClienteDeCaja } from '../../servicios/pagos-en-caja.api';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { aplicarAlMasViejo } from '../cobros/edicion-de-cobro';
import { edicionInicialDePago, resumenDelPago, type EdicionDePago, type ResumenDelPago } from './edicion-de-pago';
import {
  usarBusquedaDeCliente,
  usarDeudaDelCliente,
  usarOpcionesDelPago,
  usarPagosDelTurno,
} from './usar-datos-del-pago';
import { repartoAutomatico } from './reparto-automatico';
import { usarEnvioDelPago } from './usar-envio-del-pago';

type Opciones = ReturnType<typeof usarOpcionesDelPago>;
type Deuda = ReturnType<typeof usarDeudaDelCliente>;

/** Deja elegidos la caja (la de la dirección, o la única) y el efectivo: un toque menos en lo habitual. */
function elegirPorOmision(edicion: Ref<EdicionDePago>, opciones: Opciones, turnoPedido: string | null) {
  watch(opciones.datos, ({ turnos, medios }) => {
    const pedido = turnos.find(({ turnoId }) => turnoId === turnoPedido);
    edicion.value.turnoId = (pedido ?? (turnos.length === 1 ? turnos[0] : undefined))?.turnoId ?? null;
    edicion.value.medioId = medios.find(({ medio }) => medio === 'efectivo')?.id ?? null;
  });
}

const paraRepartir = (deuda: Deuda) =>
  (deuda.deuda.value?.cargos ?? []).map(({ id, fecha, saldo }) => ({ id, fechaEmision: fecha, saldo }));

/** Al escribir cuánto se recibió, se abona por omisión a lo más viejo; lo que el cajero cambia a mano se respeta. */
function repartirPorOmision(edicion: Ref<EdicionDePago>, deuda: Deuda): void {
  let anterior: Record<string, string> = {};
  watch(
    () => edicion.value.clienteId,
    () => (anterior = {}),
  );
  watch([() => edicion.value.monto, deuda.deuda], ([monto]) => {
    const nuevo = aplicarAlMasViejo(paraRepartir(deuda), aCentavos(monto) ?? 0);
    const reparto = repartoAutomatico(edicion.value.aplicado, anterior, nuevo);
    if (!reparto) return;
    edicion.value.aplicado = reparto;
    anterior = reparto;
  });
}

/** Lo que debe el cliente elegido, con el abono repartido por omisión. */
function usarDeudaConReparto(edicion: Ref<EdicionDePago>): Deuda {
  const deuda = usarDeudaDelCliente(() => edicion.value.clienteId);
  repartirPorOmision(edicion, deuda);
  return deuda;
}

interface DeLaPantalla {
  edicion: Ref<EdicionDePago>;
  busqueda: ReturnType<typeof usarBusquedaDeCliente>;
  deuda: Deuda;
  resumen: ComputedRef<ResumenDelPago>;
  envio: ReturnType<typeof usarEnvioDelPago>;
}

/** Elegir cliente, empezar otro pago y repartir desde lo más viejo. */
function accionesDelPago({ edicion, busqueda, deuda, resumen, envio }: DeLaPantalla) {
  /** Empieza otro pago conservando la caja y el medio. */
  function empezarDeNuevo(clienteId: string | null = null): void {
    edicion.value = { ...edicionInicialDePago(edicion.value.turnoId, edicion.value.medioId), clienteId };
    envio.errores.value = {};
    envio.resultado.value = null;
    envio.sinConfirmar.value = null;
    busqueda.texto.value = '';
    busqueda.resultados.value = [];
  }

  function repartir(): void {
    edicion.value.aplicado = aplicarAlMasViejo(paraRepartir(deuda), resumen.value.recibidoCentavos);
  }

  return { empezarDeNuevo, repartir, elegirCliente: (cliente: ClienteDeCaja) => empezarDeNuevo(cliente.id) };
}

/** Deja un pago que no se sabe si entró, solo si el cajero lo pide a sabiendas. */
function usarDescarte(empezarDeNuevo: () => void) {
  const avisos = usarAvisos();
  return async function descartar(): Promise<void> {
    const seguro = await avisos.confirmar({
      titulo: '¿Dejar este pago sin confirmar?',
      mensaje: 'El pago pudo haber entrado. Revise los pagos del turno antes de cobrar de nuevo.',
      textoConfirmar: 'Dejarlo',
    });
    if (seguro) empezarDeNuevo();
  };
}

/** Qué funciones de la empresa hacen falta para cobrar en caja. */
function usarFuncionesDelCobro() {
  const sesion = usarSesion();
  return {
    cajaEncendida: computed(() => sesion.config('cuentas-por-cobrar.funciones.caja', false)),
    carteraEncendida: computed(() => sesion.config('cuentas-por-cobrar.funciones.cartera', false)),
  };
}

/** Todo lo de «Cobro en caja»: a quién, cuánto, qué abona, los recibos y lo recibido en el turno. */
export function usarCobroEnCaja(turnoPedido: string | null = null) {
  const edicion = ref(edicionInicialDePago());
  const opciones = usarOpcionesDelPago();
  elegirPorOmision(edicion, opciones, turnoPedido);
  const busqueda = usarBusquedaDeCliente();
  const deuda = usarDeudaConReparto(edicion);
  const delTurno = usarPagosDelTurno(() => edicion.value.turnoId);
  const medio = computed(() => opciones.datos.value.medios.find(({ id }) => id === edicion.value.medioId) ?? null);
  const resumen = computed(() => resumenDelPago(edicion.value, deuda.deuda.value?.cargos ?? []));
  const envio = usarEnvioDelPago({ edicion, deuda, medio, resumen, alEnviar: () => void delTurno.cargar() });

  const acciones = accionesDelPago({ edicion, busqueda, deuda, resumen, envio });

  return {
    edicion,
    opciones,
    busqueda,
    deuda,
    delTurno,
    medio,
    resumen,
    ...envio,
    ...acciones,
    descartar: usarDescarte(() => acciones.empezarDeNuevo()),
    ...usarFuncionesDelCobro(),
  };
}
