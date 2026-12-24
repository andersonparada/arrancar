import { computed, onMounted, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiSaldos } from '../../servicios/saldos.api';
import type { Devolucion, MediosParaDevolver, SolicitudDeDevolucion } from '../../servicios/tipos-de-saldos';
import { usarClientesDelCobro } from '../cobros/usar-datos-del-cobro';
import { fechaDeHoy } from '../reglas-de-acciones';
import { conAutorizacion } from '../usar-autorizacion';
import {
  edicionDeDevolucionVacia,
  erroresDeDevolucion,
  erroresPorOrigen,
  origenesDe,
  origenesElegidos,
  resumenDeDevolucion,
  solicitudDeDevolucion,
  totalDeDevolucion,
  type Origen,
} from './edicion-de-devolucion';
import { usarSugerencias } from './usar-sugerencias-de-devolucion';
import { usarSaldoDelCliente } from './usar-saldo-del-cliente';
import { usarSegundaPersona, type PeticionDeSegundaPersona, type SegundaPersona } from './usar-segunda-persona';

type PeticionDelServidor = Pick<PeticionDeSegundaPersona, 'accion' | 'resumen'>;

/** Las cuentas y chequeras de Bancos, y si la empresa tiene Bancos y caja. */
function usarMedios() {
  const medios = ref<MediosParaDevolver>({ bancosActivo: false, cajaEncendida: false, cuentas: [], chequeras: [] });
  const falloDeMedios = ref<string | null>(null);
  const cargando = ref(true);
  onMounted(async () => {
    try {
      medios.value = await apiSaldos.mediosParaDevolver();
    } catch (error) {
      falloDeMedios.value = error instanceof Error ? error.message : 'No se pudo traer cómo devolver el dinero.';
    } finally {
      cargando.value = false;
    }
  });
  return { medios, falloDeMedios, cargandoMedios: cargando };
}

/** El cliente, lo que tiene a favor y lo escrito; el origen de la dirección se marca con todo su saldo. */
function usarEdicion(clienteInicial: string | null, origenInicial: string | null) {
  const clienteId = ref<string | null>(clienteInicial);
  const edicion = ref(edicionDeDevolucionVacia(fechaDeHoy()));
  const saldo = usarSaldoDelCliente(clienteId, ref(false));
  const origenes = computed(() => origenesDe(saldo.favor.datos.value));
  let porMarcar = origenInicial;
  watch(origenes, (lista) => {
    const origen = lista.find(({ clave }) => clave === porMarcar);
    if (!origen) return;
    edicion.value.montos = { ...edicion.value.montos, [origen.clave]: origen.libre };
    porMarcar = null;
  });
  watch(clienteId, () => (edicion.value.montos = {}));
  const total = computed(() => totalDeDevolucion(edicion.value, origenes.value));
  return { clienteId, edicion, saldo, origenes, total };
}

interface Envio {
  solicitud: SolicitudDeDevolucion;
  elegidos: Origen[];
  cliente: string;
  bancosActivo: boolean;
}

/** Abre la ventana con lo que el servidor dice que se va a autorizar; `null` si se cerró sin autorizar. */
function pedirALaOtraPersona(segunda: SegundaPersona, solicitud: SolicitudDeDevolucion) {
  return (rechazo: ErrorApi) => {
    const { accion, resumen } = rechazo.detalles as PeticionDelServidor;
    const pedido = { accion, monto: null, devolucion: solicitud };
    return segunda.pedir({ ...pedido, resumen: 'registrar esta devolución', detalle: `${rechazo.message} ${resumen}` });
  };
}

/** Registra; si el servidor pide otra persona, la solicita y repite con su autorización. */
function registrarConAutorizacion(segunda: SegundaPersona, solicitud: SolicitudDeDevolucion): Promise<Devolucion> {
  return conAutorizacion(
    (autorizacionId) => apiSaldos.devolver(autorizacionId ? { ...solicitud, autorizacionId } : solicitud),
    pedirALaOtraPersona(segunda, solicitud),
  );
}

type Datos = ReturnType<typeof usarEdicion>;

interface QuienDevuelve {
  bancosActivo: () => boolean;
  cliente: () => string;
}

function armar(datos: Datos, { bancosActivo, cliente }: QuienDevuelve): Envio {
  const origenes = datos.origenes.value;
  const opciones = { origenes, bancosActivo: bancosActivo() };
  const solicitud = solicitudDeDevolucion(datos.clienteId.value!, datos.edicion.value, opciones);
  const elegidos = origenesElegidos(datos.edicion.value, origenes);
  return { solicitud, elegidos, cliente: cliente(), bancosActivo: opciones.bancosActivo };
}

/** La solicitud ya confirmada, o `null` si el usuario se arrepintió. */
function usarConfirmacion() {
  const avisos = usarAvisos();
  return async function confirmar(envio: Envio): Promise<SolicitudDeDevolucion | null> {
    const pideSegundaPersona = envio.elegidos.some((origen) => origen.pideSegundaPersona);
    const opciones = { pideSegundaPersona, bancosActivo: envio.bancosActivo };
    const mensaje = resumenDeDevolucion(envio.cliente, envio.solicitud, opciones);
    const aceptado = await avisos.confirmar({ titulo: 'Confirmar la devolución', mensaje, textoConfirmar: 'Devolver' });
    return aceptado ? envio.solicitud : null;
  };
}

/** Revisa, confirma y registra; los errores vuelven a su campo o a su fila. */
function usarEnvio(datos: Datos, quien: QuienDevuelve) {
  const avisos = usarAvisos();
  const segunda = usarSegundaPersona();
  const confirmar = usarConfirmacion();
  const { enviando, errores, enviar } = usarFormulario();

  async function registrar(): Promise<Devolucion | null> {
    errores.value = erroresDeDevolucion(datos.edicion.value, datos.origenes.value, quien.bancosActivo());
    if (Object.keys(errores.value).length > 0 || !datos.clienteId.value) return null;
    const solicitud = await confirmar(armar(datos, quien));
    if (!solicitud) return null;
    let creada: Devolucion | null = null;
    const bien = await enviar(async () => (creada = await registrarConAutorizacion(segunda, solicitud)));
    if (!bien) errores.value = erroresPorOrigen(errores.value, datos.edicion.value, datos.origenes.value);
    else avisos.exito('Devolución registrada.');
    return creada;
  }

  return { registrar, enviando, errores: errores as Ref<Record<string, string>>, segunda };
}

export function usarNuevaDevolucion(clienteInicial: string | null, origenInicial: string | null) {
  const clientes = usarClientesDelCobro();
  const datos = usarEdicion(clienteInicial, origenInicial);
  const medios = usarMedios();
  const cliente = () => clientes.clientes.value.find(({ id }) => id === datos.clienteId.value)?.nombre ?? '';
  const envio = usarEnvio(datos, { bancosActivo: () => medios.medios.value.bancosActivo, cliente });
  const sugerencias = usarSugerencias({ ...datos, medios: medios.medios, cliente });
  return { ...datos, ...medios, ...envio, ...sugerencias, clientes };
}
