import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { apiAutorizaciones, type AccionAAutorizar, type AutorizacionConcedida } from '../servicios/autorizaciones.api';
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
import { lineasPedidas, type LineaDelCarrito, type TotalesDelCarrito } from './edicion-de-venta';
import { hashDeLaOperacion } from './hash-de-autorizacion';

/** De dónde sale lo que se cobra: se lee al enviar, no al crear el cobro. */
export interface EntornoDeCobro {
  cajaId: () => string | null;
  formaId: () => string | null;
  esDirecta: () => boolean;
  lineas: () => LineaDelCarrito[];
  totales: () => TotalesDelCarrito;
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
      lineas: lineasPedidas(this.entorno.lineas()),
      pagos: datos.pagos,
      motivoDeControl: motivo,
      motivoDeControlTexto: motivo === 'otro' ? datos.motivoTexto.trim() : null,
      ...condicionDe(datos),
    };
    const { clave, autorizaciones } = this.intentoPara(JSON.stringify(base));
    return apiVentas.registrar({
      ...base,
      claveDeIdempotencia: clave,
      autorizacionDeDescuentoId: autorizaciones.descuento ?? null,
      autorizacionDeCobroDirectoId: autorizaciones.cobro_directo_sobre_tope ?? null,
      ...(autorizaciones.exceder_limite ? { autorizacionDeLimiteId: autorizaciones.exceder_limite } : {}),
    } satisfies VentaPedida);
  }

  /** Pide a quien autoriza su aprobación de lo que el servidor reclamó, ligada a esta venta. */
  async pedirAutorizacion(accion: AccionAAutorizar, credenciales: Credenciales): Promise<AutorizacionConcedida | null> {
    const cajaId = this.entorno.cajaId();
    if (!cajaId || !this.intento) return null;
    const monto = centavosATexto(this.montoDe(accion));
    const hashDeOperacion = await hashDeLaOperacion({ accion, cajaId, referencia: this.intento.clave, monto });
    const concedida = await apiAutorizaciones.solicitar({ cajaId, accion, monto, hashDeOperacion, ...credenciales });
    this.intento.autorizaciones[accion] = concedida.autorizacionId;
    return concedida;
  }

  /** El monto que se autoriza: el descuento, lo que se va a fiar, lo que se recibe o el total. */
  montoDe(accion: AccionAAutorizar | null): number {
    const { descuento, total } = this.entorno.totales();
    if (accion === 'descuento') return descuento;
    const recibido = (this.ultimo?.pagos ?? []).reduce((suma, pago) => suma + (aCentavos(pago.monto) ?? 0), 0);
    if (accion === 'exceder_limite') return total - recibido;
    return accion === 'cobro_directo_sobre_tope' ? recibido : total;
  }

  /** La que ya no sirve no se vuelve a mandar. */
  descartarAutorizacion(accion: AccionAAutorizar): void {
    delete this.intento?.autorizaciones[accion];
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
      this.intento = { clave: crypto.randomUUID(), contenido, autorizaciones: {} };
    }
    return this.intento;
  }
}
