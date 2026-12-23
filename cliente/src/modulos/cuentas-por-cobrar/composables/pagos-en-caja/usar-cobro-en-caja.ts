import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPagosEnCaja } from '../../servicios/pagos-en-caja.api';
import type { ClienteDeCaja, MedioParaCobrar, PagoEnCaja } from '../../servicios/pagos-en-caja.api';
import { aplicarAlMasViejo } from '../cobros/edicion-de-cobro';
import { crearClaveDeIdempotencia } from './clave-de-idempotencia';
import {
  edicionInicialDePago,
  erroresDelPago,
  resumenDelPago,
  solicitudDePago,
  type EdicionDePago,
  type ResumenDelPago,
} from './edicion-de-pago';
import { confirmacionDelPago } from './textos-del-pago';
import {
  usarBusquedaDeCliente,
  usarDeudaDelCliente,
  usarOpcionesDelPago,
  usarPagosDelTurno,
} from './usar-datos-del-pago';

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

interface Envio {
  edicion: Ref<EdicionDePago>;
  deuda: Deuda;
  medio: ComputedRef<MedioParaCobrar | null>;
  resumen: ComputedRef<ResumenDelPago>;
  alRegistrar: () => void;
}

/** Muestra lo que va a pasar y espera el sí del cajero. */
function usarConfirmacionDelPago({ deuda, medio, resumen }: Envio) {
  const avisos = usarAvisos();
  return (): Promise<boolean> => {
    const texto = { cliente: deuda.deuda.value?.clienteNombre ?? '', medio: medio.value!.nombre };
    const mensaje = confirmacionDelPago(resumen.value, texto);
    return avisos.confirmar({ titulo: 'Confirmar el pago', mensaje, textoConfirmar: 'Recibir el pago' });
  };
}

/** Revisar, confirmar con el resumen y enviar; los errores del servidor vuelven a su campo. */
function usarEnvioDelPago(envio: Envio) {
  const { edicion, deuda, medio, alRegistrar } = envio;
  const { enviando, errores, enviar } = usarFormulario();
  const confirmar = usarConfirmacionDelPago(envio);
  const clave = crearClaveDeIdempotencia();
  const resultado = ref<PagoEnCaja | null>(null);

  async function registrar(): Promise<void> {
    const cargos = deuda.deuda.value?.cargos ?? [];
    errores.value = erroresDelPago(edicion.value, cargos, medio.value);
    if (Object.keys(errores.value).length > 0 || !(await confirmar())) return;
    const solicitud = solicitudDePago(edicion.value, cargos, medio.value!);
    const bien = await enviar(async () => {
      resultado.value = await apiPagosEnCaja.registrar({ ...solicitud, claveDeIdempotencia: clave.para(solicitud) });
    });
    // Si el servidor lo rechazó, lo que se debe pudo cambiar (otra caja cobró): se vuelve a pedir.
    if (!bien) return void deuda.cargar();
    clave.olvidar();
    alRegistrar();
  }

  return { registrar, resultado, errores, enviando };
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
    busqueda.texto.value = '';
    busqueda.resultados.value = [];
  }

  function repartir(): void {
    const cargos = (deuda.deuda.value?.cargos ?? []).map(({ id, fecha, saldo }) => ({
      id,
      fechaEmision: fecha,
      saldo,
    }));
    edicion.value.aplicado = aplicarAlMasViejo(cargos, resumen.value.recibidoCentavos);
  }

  return { empezarDeNuevo, repartir, elegirCliente: (cliente: ClienteDeCaja) => empezarDeNuevo(cliente.id) };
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
  const deuda = usarDeudaDelCliente(() => edicion.value.clienteId);
  const delTurno = usarPagosDelTurno(() => edicion.value.turnoId);
  const medio = computed(() => opciones.datos.value.medios.find(({ id }) => id === edicion.value.medioId) ?? null);
  const resumen = computed(() => resumenDelPago(edicion.value, deuda.deuda.value?.cargos ?? []));
  const envio = usarEnvioDelPago({ edicion, deuda, medio, resumen, alRegistrar: () => void delTurno.cargar() });

  return {
    edicion,
    opciones,
    busqueda,
    deuda,
    delTurno,
    medio,
    resumen,
    ...envio,
    ...accionesDelPago({ edicion, busqueda, deuda, resumen, envio }),
    ...usarFuncionesDelCobro(),
  };
}
