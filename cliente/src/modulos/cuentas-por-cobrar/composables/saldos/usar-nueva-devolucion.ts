import { computed, onMounted, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { apiSaldos } from '../../servicios/saldos.api';
import type { Devolucion, MediosParaDevolver, SolicitudDeDevolucion } from '../../servicios/tipos-de-saldos';
import { usarClientesDelCobro } from '../cobros/usar-datos-del-cobro';
import { fechaDeHoy } from '../reglas-de-acciones';
import {
  edicionDeDevolucionVacia,
  erroresDeDevolucion,
  erroresPorOrigen,
  operacionDeDevolucion,
  origenesDe,
  origenesElegidos,
  resumenDeDevolucion,
  solicitudDeDevolucion,
  totalDeDevolucion,
  type Origen,
} from './edicion-de-devolucion';
import { hashDeDevolucion } from './hashes-de-saldos';
import { usarSugerencias } from './usar-sugerencias-de-devolucion';
import { usarSaldoDelCliente } from './usar-saldo-del-cliente';
import { usarSegundaPersona, type SegundaPersona } from './usar-segunda-persona';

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

/** La autorización de otra persona si el dinero salió de un cobro directo; `null` si se cerró sin autorizar. */
async function autorizar({ solicitud, cliente }: Envio, segunda: SegundaPersona) {
  const total = operacionDeDevolucion(solicitud).origenes.reduce((suma, { centavos }) => suma + centavos, 0);
  return segunda.pedir({
    accion: 'devolver_saldo_directo',
    monto: centavosATexto(total),
    hashDeOperacion: await hashDeDevolucion(operacionDeDevolucion(solicitud)),
    resumen: `devolver dinero de un cobro directo a ${cliente}`,
  });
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

/** La solicitud ya confirmada (y autorizada si toca), o `null` si el usuario se arrepintió. */
function usarConfirmacion(segunda: SegundaPersona) {
  const avisos = usarAvisos();
  return async function confirmar(envio: Envio): Promise<SolicitudDeDevolucion | null> {
    const pideSegundaPersona = envio.elegidos.some((origen) => origen.pideSegundaPersona);
    const opciones = { pideSegundaPersona, bancosActivo: envio.bancosActivo };
    const mensaje = resumenDeDevolucion(envio.cliente, envio.solicitud, opciones);
    const aceptado = await avisos.confirmar({ titulo: 'Confirmar la devolución', mensaje, textoConfirmar: 'Devolver' });
    if (!aceptado) return null;
    if (!pideSegundaPersona) return envio.solicitud;
    const autorizacionId = await autorizar(envio, segunda);
    return autorizacionId ? { ...envio.solicitud, autorizacionId } : null;
  };
}

/** Revisa, confirma y registra; los errores vuelven a su campo o a su fila. */
function usarEnvio(datos: Datos, quien: QuienDevuelve) {
  const avisos = usarAvisos();
  const segunda = usarSegundaPersona();
  const confirmar = usarConfirmacion(segunda);
  const { enviando, errores, enviar } = usarFormulario();

  async function registrar(): Promise<Devolucion | null> {
    errores.value = erroresDeDevolucion(datos.edicion.value, datos.origenes.value, quien.bancosActivo());
    if (Object.keys(errores.value).length > 0 || !datos.clienteId.value) return null;
    const solicitud = await confirmar(armar(datos, quien));
    if (!solicitud) return null;
    let creada: Devolucion | null = null;
    const bien = await enviar(async () => (creada = await apiSaldos.devolver(solicitud)));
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
