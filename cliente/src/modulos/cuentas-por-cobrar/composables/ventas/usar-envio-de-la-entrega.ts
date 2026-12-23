import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { apiAutorizaciones } from '../../servicios/autorizaciones.api';
import { apiVentas, type EntregaPedida, type Venta } from '../../servicios/ventas.api';
import { hashDeLaOperacion } from '../hash-de-autorizacion';
import { autorizacionQuePide, autorizacionQueYaNoSirve, esMotivoDeControlPedido } from '../reglas-del-mostrador';
import type { Credenciales } from '../usar-cobro';

export interface EnvioDeEntrega {
  venta: () => Venta | null;
  /** Lo que quedará fiado: es el monto que se autoriza al pasar el límite. */
  porFinanciar: () => number;
  /** Lo que se cobra al entregar: es el monto que se autoriza en la venta directa sobre el tope. */
  cobrado: () => number;
  pedido: () => Omit<EntregaPedida, 'autorizacionDeLimiteId' | 'autorizacionDeCobroDirectoId'>;
  alEntregar: (venta: Venta) => void;
  /** El pedido ya se entregó o se anuló: hay que volver a leerlo. */
  alYaNoEstar: () => void;
}

/** El código y los detalles del error de la API, si lo es. */
const delError = (error: unknown) =>
  error instanceof ErrorApi ? { codigo: error.codigo, detalles: error.detalles } : { codigo: '', detalles: null };

interface Estado {
  entregando: Ref<boolean>;
  motivoPedido: Ref<boolean>;
  autorizacionPedida: Ref<AutorizacionDeEntrega | null>;
}

type AutorizacionDeEntrega = 'exceder_limite' | 'cobro_directo_sobre_tope';
type Autorizaciones = Partial<Record<AutorizacionDeEntrega, string>>;

const esDeLaEntrega = (accion: string | null): accion is AutorizacionDeEntrega =>
  accion === 'exceder_limite' || accion === 'cobro_directo_sobre_tope';

interface EnvioEnCurso {
  entorno: EnvioDeEntrega;
  estado: Estado;
  concedidas: Autorizaciones;
}

/** Descarta la autorización que ya no sirve y vuelve a abrir la ventana, sin perder lo escrito. */
function volverAPedir({ estado, concedidas }: EnvioEnCurso, accion: AutorizacionDeEntrega, error: unknown): void {
  delete concedidas[accion];
  estado.autorizacionPedida.value = accion;
  usarAvisos().error(error instanceof Error ? error.message : 'Pida la autorización de nuevo.');
}

/** Lo que el servidor respondió: pide la autorización, pide el motivo, o es un error para mostrar tal cual. */
function reaccionar(envio: EnvioEnCurso, error: unknown): void {
  const { entorno, estado } = envio;
  const { codigo, detalles } = delError(error);
  const vencida = autorizacionQueYaNoSirve(codigo, detalles);
  if (vencida && vencida !== 'descuento') return volverAPedir(envio, vencida, error);
  const accion = autorizacionQuePide(codigo, entorno.venta()?.turnoId === null, detalles);
  if (esDeLaEntrega(accion)) return void (estado.autorizacionPedida.value = accion);
  if (esMotivoDeControlPedido(codigo)) estado.motivoPedido.value = true;
  usarAvisos().error(error instanceof Error ? error.message : 'No se pudo entregar el pedido.');
  if (codigo === 'pedido_no_entregable') entorno.alYaNoEstar();
}

/** La entrega no lleva clave de idempotencia: repetirla responde `pedido_no_entregable` y se vuelve a leer. */
function crearEntrega(entorno: EnvioDeEntrega, estado: Estado, concedidas: Autorizaciones) {
  return async function entregar(): Promise<void> {
    const venta = entorno.venta();
    if (!venta || estado.entregando.value) return;
    estado.entregando.value = true;
    try {
      const pedida = {
        ...entorno.pedido(),
        autorizacionDeLimiteId: concedidas.exceder_limite ?? null,
        autorizacionDeCobroDirectoId: concedidas.cobro_directo_sobre_tope ?? null,
      };
      entorno.alEntregar(await apiVentas.entregar(venta.id, pedida));
    } catch (error) {
      reaccionar({ entorno, estado, concedidas }, error);
    } finally {
      estado.entregando.value = false;
    }
  };
}

/** La autorización, ligada a este pedido y a su monto. */
async function pedirAutorizacion(
  accion: AutorizacionDeEntrega,
  { venta, centavos, credenciales }: { venta: Venta; centavos: number; credenciales: Credenciales },
): Promise<string> {
  const operacion = { accion, cajaId: venta.cajaId, referencia: venta.id, monto: centavosATexto(centavos) };
  const hashDeOperacion = await hashDeLaOperacion(operacion);
  return (await apiAutorizaciones.solicitar({ ...operacion, hashDeOperacion, ...credenciales })).autorizacionId;
}

interface PasosDeAutorizacion {
  entorno: EnvioDeEntrega;
  estado: Estado;
  concedidas: Autorizaciones;
  montoDe: () => number;
  formulario: ReturnType<typeof usarFormulario>;
  entregar: () => Promise<void>;
}

/** Pide la autorización que el servidor exigió y, concedida, repite la entrega. */
function crearAutorizacion({ entorno, estado, concedidas, montoDe, formulario, entregar }: PasosDeAutorizacion) {
  return async function autorizar(credenciales: Credenciales): Promise<void> {
    const venta = entorno.venta();
    const accion = estado.autorizacionPedida.value;
    if (!venta || !accion) return;
    const concedida = await formulario.enviar(async () => {
      concedidas[accion] = await pedirAutorizacion(accion, { venta, centavos: montoDe(), credenciales });
    });
    if (!concedida) return;
    estado.autorizacionPedida.value = null;
    await entregar();
  };
}

/** Envía la entrega y, si el servidor pide algo (motivo o una autorización), lo pide y la repite. */
export function usarEnvioDeLaEntrega(entorno: EnvioDeEntrega) {
  const formulario = usarFormulario();
  const estado: Estado = { entregando: ref(false), motivoPedido: ref(false), autorizacionPedida: ref(null) };
  const concedidas: Autorizaciones = {};
  const entregar = crearEntrega(entorno, estado, concedidas);
  const montoDe = () =>
    estado.autorizacionPedida.value === 'exceder_limite' ? entorno.porFinanciar() : entorno.cobrado();

  return {
    ...estado,
    autorizar: crearAutorizacion({ entorno, estado, concedidas, montoDe, formulario, entregar }),
    entregar,
    autorizando: formulario.enviando,
    erroresDeAutorizacion: formulario.errores,
    montoAutorizado: computed(() => centavosATexto(montoDe())),
  };
}
