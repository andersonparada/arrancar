import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { apiAutorizaciones, type AccionAAutorizar, type AutorizacionConcedida } from '../servicios/autorizaciones.api';
import {
  apiVentas,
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
}

export interface Credenciales {
  usuario: string;
  contrasena: string;
  /** Para qué sale un lote vencido. */
  motivo?: string;
}

/** Los intentos de una misma venta comparten clave de idempotencia mientras lo cobrado no cambie (§4.7). */
interface Intento {
  clave: string;
  contenido: string;
  autorizaciones: Partial<Record<AccionAAutorizar, string>>;
  motivoDeLoteVencido: string | null;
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
    };
    const { clave, autorizaciones, motivoDeLoteVencido } = this.intentoPara(JSON.stringify(base));
    return apiVentas.registrar({
      ...base,
      claveDeIdempotencia: clave,
      autorizacionDeDescuentoId: autorizaciones.descuento ?? null,
      autorizacionDeCobroDirectoId: autorizaciones.cobro_directo_sobre_tope ?? null,
      autorizacionDeLoteVencidoId: autorizaciones.vender_lote_vencido ?? null,
      motivoDeLoteVencido,
    } satisfies VentaPedida);
  }

  /** Pide a quien autoriza su aprobación de lo que el servidor reclamó, ligada a esta venta. */
  async pedirAutorizacion(accion: AccionAAutorizar, credenciales: Credenciales): Promise<AutorizacionConcedida | null> {
    const cajaId = this.entorno.cajaId();
    if (!cajaId || !this.intento) return null;
    const { totales } = this.entorno;
    const sinMonto = accion === 'vender_lote_vencido';
    const monto = sinMonto ? null : centavosATexto(accion === 'descuento' ? totales().descuento : totales().total);
    const hashDeOperacion = await hashDeLaOperacion({ accion, cajaId, referencia: this.intento.clave, monto });
    const { usuario, contrasena, motivo } = credenciales;
    const solicitud = { cajaId, accion, monto, hashDeOperacion, usuario, contrasena };
    const concedida = await apiAutorizaciones.solicitar(solicitud);
    this.intento.autorizaciones[accion] = concedida.autorizacionId;
    if (sinMonto) this.intento.motivoDeLoteVencido = motivo?.trim() ?? null;
    return concedida;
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
      this.intento = { clave: crypto.randomUUID(), contenido, autorizaciones: {}, motivoDeLoteVencido: null };
    }
    return this.intento;
  }
}
