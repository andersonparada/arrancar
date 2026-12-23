import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { apiAutorizaciones } from '../../servicios/autorizaciones.api';
import { apiVentas, type EntregaPedida, type Venta } from '../../servicios/ventas.api';
import { hashDeLaOperacion } from '../hash-de-autorizacion';
import { autorizacionQuePide, esMotivoDeControlPedido } from '../reglas-del-mostrador';
import type { Credenciales } from '../usar-cobro';

export interface EnvioDeEntrega {
  venta: () => Venta | null;
  /** Lo que quedará fiado: es el monto que se autoriza al pasar el límite. */
  porFinanciar: () => number;
  pedido: () => Omit<EntregaPedida, 'autorizacionDeLimiteId'>;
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
  pideAutorizacion: Ref<boolean>;
}

/** Lo que el servidor respondió: pide la autorización, pide el motivo, o es un error para mostrar tal cual. */
function reaccionar(entorno: EnvioDeEntrega, estado: Estado, error: unknown): void {
  const { codigo, detalles } = delError(error);
  if (autorizacionQuePide(codigo, false, detalles)) return void (estado.pideAutorizacion.value = true);
  if (esMotivoDeControlPedido(codigo)) estado.motivoPedido.value = true;
  usarAvisos().error(error instanceof Error ? error.message : 'No se pudo entregar el pedido.');
  if (codigo === 'pedido_no_entregable') entorno.alYaNoEstar();
}

function crearEntrega(entorno: EnvioDeEntrega, estado: Estado) {
  return async function entregar(autorizacionDeLimiteId: string | null = null): Promise<void> {
    const venta = entorno.venta();
    if (!venta || estado.entregando.value) return;
    estado.entregando.value = true;
    try {
      entorno.alEntregar(await apiVentas.entregar(venta.id, { ...entorno.pedido(), autorizacionDeLimiteId }));
    } catch (error) {
      reaccionar(entorno, estado, error);
    } finally {
      estado.entregando.value = false;
    }
  };
}

/** La autorización del límite, ligada a este pedido y a lo que quedará fiado; `null` si no se concedió. */
async function pedirAutorizacion(entorno: EnvioDeEntrega, venta: Venta, credenciales: Credenciales): Promise<string> {
  const monto = centavosATexto(entorno.porFinanciar());
  const operacion = { accion: 'exceder_limite' as const, cajaId: venta.cajaId, referencia: venta.id, monto };
  const hashDeOperacion = await hashDeLaOperacion(operacion);
  return (await apiAutorizaciones.solicitar({ ...operacion, hashDeOperacion, ...credenciales })).autorizacionId;
}

/** Envía la entrega y, si el servidor pide algo (motivo o autorización del límite), lo pide y la repite. */
export function usarEnvioDeLaEntrega(entorno: EnvioDeEntrega) {
  const formulario = usarFormulario();
  const estado: Estado = { entregando: ref(false), motivoPedido: ref(false), pideAutorizacion: ref(false) };
  const entregar = crearEntrega(entorno, estado);

  async function autorizar(credenciales: Credenciales): Promise<void> {
    const venta = entorno.venta();
    if (!venta) return;
    let autorizacionId = '';
    await formulario.enviar(async () => {
      autorizacionId = await pedirAutorizacion(entorno, venta, credenciales);
    });
    if (!autorizacionId) return;
    estado.pideAutorizacion.value = false;
    await entregar(autorizacionId);
  }

  return {
    ...estado,
    autorizar,
    entregar: () => entregar(),
    autorizando: formulario.enviando,
    erroresDeAutorizacion: formulario.errores,
    montoAutorizado: computed(() => centavosATexto(entorno.porFinanciar())),
  };
}
