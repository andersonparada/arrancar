import { computed, ref, type ComputedRef, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { ClienteDeCaja } from '../../servicios/pagos-en-caja.api';
import { aplicarAlMasViejo } from '../cobros/edicion-de-cobro';
import { edicionInicialDePago, resumenDelPago, type EdicionDePago, type ResumenDelPago } from './edicion-de-pago';
import {
  usarBusquedaDeCliente,
  usarDeudaDelCliente,
  usarOpcionesDelPago,
  usarPagosDelTurno,
} from './usar-datos-del-pago';
import { elegirPorOmision, paraRepartir, repartirPorOmision } from './omisiones-del-pago';
import type { SolicitudEnviada } from './pago-pendiente';
import { usarEnvioDelPago } from './usar-envio-del-pago';

type Deuda = ReturnType<typeof usarDeudaDelCliente>;

/** Lo que debe el cliente elegido, con el abono repartido por omisión (salvo en un pago ya enviado). */
function usarDeudaConReparto(edicion: Ref<EdicionDePago>, congelado: () => boolean): Deuda {
  const deuda = usarDeudaDelCliente(() => edicion.value.clienteId);
  repartirPorOmision(edicion, deuda, congelado);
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
    envio.soltar();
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

/** Lo que se está escribiendo, lo que debe el cliente, lo recibido en el turno y el envío. */
function usarPagoEnPantalla(turnoPedido: string | null) {
  const edicion = ref(edicionInicialDePago());
  const opciones = usarOpcionesDelPago();
  elegirPorOmision(edicion, opciones, turnoPedido);
  const sinConfirmar = ref<SolicitudEnviada | null>(null);
  const deuda = usarDeudaConReparto(edicion, () => sinConfirmar.value !== null);
  const delTurno = usarPagosDelTurno(() => edicion.value.turnoId);
  const medio = computed(() => opciones.datos.value.medios.find(({ id }) => id === edicion.value.medioId) ?? null);
  const resumen = computed(() => resumenDelPago(edicion.value, deuda.deuda.value?.cargos ?? []));
  const alEnviar = () => void delTurno.cargar();
  const envio = usarEnvioDelPago({ edicion, deuda, medio, resumen, sinConfirmar, alEnviar });
  return { edicion, opciones, deuda, delTurno, medio, resumen, envio };
}

/** Todo lo de «Cobro en caja»: a quién, cuánto, qué abona, los recibos y lo recibido en el turno. */
export function usarCobroEnCaja(turnoPedido: string | null = null) {
  const { envio, ...pago } = usarPagoEnPantalla(turnoPedido);
  const busqueda = usarBusquedaDeCliente();
  const acciones = accionesDelPago({ ...pago, busqueda, envio });

  return {
    ...pago,
    busqueda,
    ...envio,
    ...acciones,
    descartar: usarDescarte(() => acciones.empezarDeNuevo()),
    ...usarFuncionesDelCobro(),
  };
}
