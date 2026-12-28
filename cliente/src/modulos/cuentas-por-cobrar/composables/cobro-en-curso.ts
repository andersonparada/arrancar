import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import {
  apiAutorizaciones,
  type AccionAAutorizar,
  type AccionConMonto,
  type AutorizacionConcedida,
} from '../servicios/autorizaciones.api';
import type { SalidaConVencidos } from '../servicios/lotes-vencidos.api';
import type { AnticipoSolicitado } from '../servicios/tipos-de-cobros';
import {
  apiVentas,
  type CondicionDeVenta,
  type EntregaDeVenta,
  type MotivoDeControl,
  type PagoPedido,
  type Venta,
  type VentaPedida,
} from '../servicios/ventas.api';
import { autorizarVencido, type CredencialesDeVencido, type VencidoAutorizado } from './autorizacion-de-vencido';
import { type LineaDelCarrito, type TotalesDelCarrito } from './edicion-de-venta';
import { lineasPedidas } from './lineas-pedidas';
import { hashDeLaOperacion } from './hash-de-autorizacion';

/** De dónde sale lo que se cobra: se lee al enviar, no al crear el cobro. */
export interface EntornoDeCobro {
  cajaId: () => string | null;
  formaId: () => string | null;
  esDirecta: () => boolean;
  lineas: () => LineaDelCarrito[];
  totales: () => TotalesDelCarrito;
  /** La venta con factura se manda a otra ruta, con los datos de la factura y sus precios. */
  enviar?: (venta: VentaPedida) => Promise<Venta>;
  /** Lo que además cambia el contenido de la venta (la factura y sus precios). */
  huellaExtra?: () => string;
}

export interface DatosDelCobro {
  pagos: PagoPedido[];
  motivo: MotivoDeControl | null;
  motivoTexto: string;
  clienteId?: string | null;
  condicion?: CondicionDeVenta;
  entrega?: EntregaDeVenta;
  anticipo?: AnticipoSolicitado;
}

export interface Credenciales {
  usuario: string;
  contrasena: string;
}

/** Los intentos de una misma venta comparten clave de idempotencia mientras lo cobrado no cambie (§4.7). */
interface Intento {
  clave: string;
  contenido: string;
  autorizaciones: Partial<Record<AccionAAutorizar, string>>;
  vencido: VencidoAutorizado | null;
}

/** Lo que solo va cuando la venta no es la de siempre: con cliente, al crédito o como pedido. */
function condicionDe({ clienteId, condicion, entrega, anticipo }: DatosDelCobro) {
  return {
    ...(clienteId ? { clienteId } : {}),
    ...(condicion && condicion !== 'contado' ? { condicion } : {}),
    ...(entrega === 'pendiente' ? { entrega } : {}),
    ...(anticipo ? { anticipo } : {}),
  };
}

/** Un pedido escoge sus lotes al entregarse. */
const lineasALlevar = (lineas: LineaDelCarrito[], { entrega }: DatosDelCobro): LineaDelCarrito[] =>
  entrega === 'pendiente' ? lineas.map(({ lotes: _lotes, ...linea }) => linea) : lineas;

/** La clave del intento y lo que ya autorizaron para él. */
function autorizacionesDelIntento({ clave, autorizaciones, vencido }: Intento) {
  return {
    claveDeIdempotencia: clave,
    autorizacionDeDescuentoId: autorizaciones.descuento ?? null,
    autorizacionDeCobroDirectoId: autorizaciones.cobro_directo_sobre_tope ?? null,
    autorizacionDeLoteVencidoId: null,
    motivoDeLoteVencido: null,
    ...vencido,
    ...(autorizaciones.exceder_limite ? { autorizacionDeLimiteId: autorizaciones.exceder_limite } : {}),
  };
}

/**
 * El cobro de una venta, sin Vue: la clave de idempotencia que no cambia mientras el contenido sea el mismo, las
 * autorizaciones ligadas a esa clave y el último cobro, para repetirlo cuando llega la autorización.
 */
export class CobroEnCurso {
  private intento: Intento | null = null;
  private ultimo: DatosDelCobro | null = null;

  constructor(private readonly entorno: EntornoDeCobro) {}

  get ultimoCobro(): DatosDelCobro | null {
    return this.ultimo;
  }

  /** Registra la venta con el carrito actual; si ya hay una autorización de este mismo contenido, la manda. */
  registrar(datos: DatosDelCobro): Promise<Venta> {
    this.ultimo = datos;
    const { motivo } = datos;
    const base = {
      cajaId: this.entorno.cajaId() ?? '',
      formaId: this.entorno.formaId() ?? '',
      lineas: lineasPedidas(lineasALlevar(this.entorno.lineas(), datos)),
      pagos: datos.pagos,
      motivoDeControl: motivo,
      motivoDeControlTexto: motivo === 'otro' ? datos.motivoTexto.trim() : null,
      ...condicionDe(datos),
    };
    const contenido = JSON.stringify(base) + (this.entorno.huellaExtra?.() ?? '');
    const enviar = this.entorno.enviar ?? ((venta: VentaPedida) => apiVentas.registrar(venta));
    return enviar({ ...base, ...autorizacionesDelIntento(this.intentoPara(contenido)) });
  }

  /** Pide a quien autoriza su aprobación de lo que el servidor reclamó, ligada a esta venta. */
  async pedirAutorizacion(accion: AccionConMonto, credenciales: Credenciales): Promise<AutorizacionConcedida | null> {
    const cajaId = this.entorno.cajaId();
    if (!cajaId || !this.intento) return null;
    const monto = centavosATexto(this.montoDe(accion));
    const hashDeOperacion = await hashDeLaOperacion({ accion, cajaId, referencia: this.intento.clave, monto });
    const { usuario, contrasena } = credenciales;
    const solicitud = { cajaId, accion, monto, hashDeOperacion, usuario, contrasena };
    const concedida = await apiAutorizaciones.solicitar(solicitud);
    this.intento.autorizaciones[accion] = concedida.autorizacionId;
    return concedida;
  }

  /** Lo que se va a vender, para que quien autoriza un lote vencido vea qué autoriza. */
  salidaConVencidos(): SalidaConVencidos | null {
    const cajaId = this.entorno.cajaId();
    if (!cajaId || !this.intento) return null;
    const lineas = lineasPedidas(this.entorno.lineas());
    const clienteId = this.ultimo?.clienteId || null;
    return { tipo: 'venta', cajaId, claveDeIdempotencia: this.intento.clave, clienteId, lineas };
  }

  async autorizarLoteVencido(credenciales: CredencialesDeVencido): Promise<AutorizacionConcedida | null> {
    const salida = this.salidaConVencidos();
    if (salida?.tipo !== 'venta' || !this.intento) return null;
    const { concedida, ...vencido } = await autorizarVencido(salida.cajaId, salida, credenciales);
    this.intento.vencido = vencido;
    return concedida;
  }

  /** El monto que se autoriza: el descuento, lo que se va a fiar, lo que se recibe o el total. */
  montoDe(accion: AccionAAutorizar | null): number {
    const { descuento, total, rebaja = 0 } = this.entorno.totales();
    if (accion === 'descuento') return descuento + rebaja;
    const recibido = (this.ultimo?.pagos ?? []).reduce((suma, pago) => suma + (aCentavos(pago.monto) ?? 0), 0);
    if (accion === 'exceder_limite') return total - recibido;
    return accion === 'cobro_directo_sobre_tope' ? recibido : total;
  }

  /** La que ya no sirve no se vuelve a mandar. */
  descartarAutorizacion(accion: AccionAAutorizar): void {
    if (accion !== 'vender_lote_vencido') delete this.intento?.autorizaciones[accion];
    else if (this.intento) this.intento.vencido = null;
  }

  /** Una clave que el servidor ya conoce con otro contenido no se reusa. */
  descartarLaClave(): void {
    this.intento = null;
  }

  olvidar(): void {
    this.intento = null;
    this.ultimo = null;
  }

  private intentoPara(contenido: string): Intento {
    if (this.intento?.contenido !== contenido) {
      this.intento = { clave: crypto.randomUUID(), contenido, autorizaciones: {}, vencido: null };
    }
    return this.intento;
  }
}
