import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { apiAutorizaciones, type AccionAAutorizar } from '../../servicios/autorizaciones.api';
import type { SalidaConVencidos } from '../../servicios/lotes-vencidos.api';
import { apiVentas, type EntregaPedida, type Venta } from '../../servicios/ventas.api';
import { autorizarVencido, type CredencialesDeVencido } from '../autorizacion-de-vencido';
import { hashDeLaOperacion } from '../hash-de-autorizacion';
import { autorizacionQuePide, esMotivoDeControlPedido } from '../reglas-del-mostrador';
import type { Credenciales } from '../usar-cobro';

export interface EnvioDeEntrega {
  venta: () => Venta | null;
  /** Lo que quedará fiado: es el monto que se autoriza al pasar el límite. */
  porFinanciar: () => number;
  pedido: () => Pick<EntregaPedida, 'pagos' | 'motivoDeControl' | 'motivoDeControlTexto' | 'lotes'>;
  alEntregar: (venta: Venta) => void;
  /** El pedido ya se entregó o se anuló: hay que volver a leerlo. */
  alYaNoEstar: () => void;
}

/** El código y los detalles del error de la API, si lo es. */
const delError = (error: unknown) =>
  error instanceof ErrorApi ? { codigo: error.codigo, detalles: error.detalles } : { codigo: '', detalles: null };

/** Las autorizaciones ya concedidas, que se mandan al repetir la entrega. */
type Autorizadas = Omit<EntregaPedida, keyof ReturnType<EnvioDeEntrega['pedido']>>;

interface Estado {
  entregando: Ref<boolean>;
  motivoPedido: Ref<boolean>;
  pideAutorizacion: Ref<AccionAAutorizar | null>;
  autorizadas: Ref<Autorizadas>;
}

/** Lo que el servidor respondió: pide una autorización, pide el motivo, o es un error para mostrar tal cual. */
function reaccionar(entorno: EnvioDeEntrega, estado: Estado, error: unknown): void {
  const { codigo, detalles } = delError(error);
  const accion = autorizacionQuePide(codigo, false, detalles);
  if (accion) return void (estado.pideAutorizacion.value = accion);
  if (esMotivoDeControlPedido(codigo)) estado.motivoPedido.value = true;
  usarAvisos().error(error instanceof Error ? error.message : 'No se pudo entregar el pedido.');
  if (codigo === 'pedido_no_entregable') entorno.alYaNoEstar();
}

function crearEntrega(entorno: EnvioDeEntrega, estado: Estado) {
  return async function entregar(): Promise<void> {
    const venta = entorno.venta();
    if (!venta || estado.entregando.value) return;
    estado.entregando.value = true;
    try {
      const solicitud = { ...entorno.pedido(), ...estado.autorizadas.value };
      entorno.alEntregar(await apiVentas.entregar(venta.id, solicitud));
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

/** La salida de este pedido, para que quien autoriza un lote vencido vea qué autoriza. */
const salidaDe = (entorno: EnvioDeEntrega, venta: Venta): SalidaConVencidos => ({
  tipo: 'entrega',
  ventaId: venta.id,
  lotes: entorno.pedido().lotes,
});

/** La autorización del lote vencido, ligada a este pedido y a los lotes elegidos. */
async function pedirVencido(entorno: EnvioDeEntrega, venta: Venta, credenciales: CredencialesDeVencido) {
  const { concedida: _concedida, ...vencido } = await autorizarVencido(
    venta.cajaId,
    salidaDe(entorno, venta),
    credenciales,
  );
  return vencido;
}

/** Pide la autorización y, si la dan, la guarda y repite la entrega. */
function autorizacionesDe(entorno: EnvioDeEntrega, estado: Estado, entregar: () => Promise<void>) {
  const formulario = usarFormulario();

  async function conAutorizacion(pedir: (venta: Venta) => Promise<Partial<Autorizadas>>): Promise<void> {
    const venta = entorno.venta();
    if (!venta) return;
    const concedida = await formulario.enviar(async () => {
      estado.autorizadas.value = { ...estado.autorizadas.value, ...(await pedir(venta)) };
    });
    if (!concedida) return;
    estado.pideAutorizacion.value = null;
    await entregar();
  }

  return {
    autorizar: (credenciales: Credenciales) =>
      conAutorizacion(async (venta) => ({
        autorizacionDeLimiteId: await pedirAutorizacion(entorno, venta, credenciales),
      })),
    autorizarLoteVencido: (credenciales: CredencialesDeVencido) =>
      conAutorizacion((venta) => pedirVencido(entorno, venta, credenciales)),
    autorizando: formulario.enviando,
    erroresDeAutorizacion: formulario.errores,
  };
}

/** Envía la entrega y, si el servidor pide algo (motivo o autorización), lo pide y la repite. */
export function usarEnvioDeLaEntrega(entorno: EnvioDeEntrega) {
  const estado: Estado = {
    entregando: ref(false),
    motivoPedido: ref(false),
    pideAutorizacion: ref(null),
    autorizadas: ref({ autorizacionDeLimiteId: null }),
  };
  const entregar = crearEntrega(entorno, estado);
  const nueva = () => ((estado.autorizadas.value = { autorizacionDeLimiteId: null }), entregar());

  return {
    ...estado,
    ...autorizacionesDe(entorno, estado, entregar),
    entregar: nueva,
    salidaConVencidos: computed(() => {
      const venta = entorno.venta();
      return venta && estado.pideAutorizacion.value === 'vender_lote_vencido' ? salidaDe(entorno, venta) : null;
    }),
    montoAutorizado: computed(() => centavosATexto(entorno.porFinanciar())),
  };
}
