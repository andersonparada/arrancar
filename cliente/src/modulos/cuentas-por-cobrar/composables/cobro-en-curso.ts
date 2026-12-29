import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import {
  apiAutorizaciones,
  type AccionAAutorizar,
  type AccionConMonto,
  type AutorizacionConcedida,
} from '../servicios/autorizaciones.api';
import { apiFacturaElectronica } from '../servicios/factura-electronica.api';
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
import { autorizarVencido, type CredencialesDeVencido } from './autorizacion-de-vencido';
import { type LineaDelCarrito, type TotalesDelCarrito } from './edicion-de-venta';
import { lineasPedidas } from './lineas-pedidas';
import { hashDeLaOperacion } from './hash-de-autorizacion';
import { IntentoDeVenta, type Intento } from './intento-de-venta';
import type { AlmacenDeVentaPendiente } from './venta-pendiente';

/** De dónde sale lo que se cobra: se lee al enviar, no al crear el cobro. */
export interface EntornoDeCobro {
  cajaId: () => string | null;
  formaId: () => string | null;
  esDirecta: () => boolean;
  lineas: () => LineaDelCarrito[];
  totales: () => TotalesDelCarrito;
  /** La venta con factura se manda a otra ruta, con los datos de la factura y sus precios. */
  preparar?: (venta: VentaPedida) => VentaPedida;
  enviar?: (venta: VentaPedida) => Promise<Venta>;
  /** Dónde queda la venta de la que no se supo si se guardó. */
  pendiente?: AlmacenDeVentaPendiente;
  /** Por qué lo que está en pantalla es otra venta que la sin confirmar; `null` si es la misma. */
  otraVenta?: (pendiente: VentaPedida) => string | null;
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
  /** Solo con forma de certificador: el nombre escrito para la factura a consumidor final (puede ir vacío). */
  nombreEnFactura?: string;
}

export interface Credenciales {
  usuario: string;
  contrasena: string;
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

const facturaDe = ({ nombreEnFactura }: DatosDelCobro) =>
  nombreEnFactura === undefined ? {} : { nombreDelConsumidorFinal: nombreEnFactura.trim() || null };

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
 * El cobro de una venta, sin Vue: las autorizaciones ligadas a la clave del intento y el último cobro, para repetirlo
 * cuando llega la autorización o hay que comprobar si quedó guardado.
 */
export class CobroEnCurso {
  readonly intento: IntentoDeVenta;
  private ultimo: DatosDelCobro | null = null;

  constructor(private readonly entorno: EntornoDeCobro) {
    this.intento = new IntentoDeVenta(entorno.pendiente);
  }

  get ultimoCobro(): DatosDelCobro | null {
    return this.ultimo;
  }

  /** Registra la venta con el carrito actual; si ya hay una autorización de este mismo contenido, la manda. */
  registrar(datos: DatosDelCobro): Promise<Venta> {
    // Otra venta tomaría la clave de la que no se confirmó y la borraría sin avisar.
    const impedimento = this.impedimento();
    return impedimento ? Promise.reject(new Error(impedimento)) : this.armarYEnviar(datos);
  }

  private armarYEnviar(datos: DatosDelCobro): Promise<Venta> {
    this.ultimo = datos;
    const { motivo } = datos;
    const lineas = this.entorno.lineas();
    const base = {
      cajaId: this.cajaId() ?? '',
      formaId: this.entorno.formaId() ?? '',
      lineas: lineasPedidas(lineasALlevar(lineas, datos)),
      pagos: datos.pagos,
      motivoDeControl: motivo,
      motivoDeControlTexto: motivo === 'otro' ? datos.motivoTexto.trim() : null,
      ...condicionDe(datos),
      ...facturaDe(datos),
    };
    const contenido = JSON.stringify(base) + (this.entorno.huellaExtra?.() ?? '');
    const venta = { ...base, ...autorizacionesDelIntento(this.intento.para(contenido)) };
    const cuerpo = this.entorno.preparar?.(venta) ?? venta;
    return this.intento.enviar({ cuerpo, lineas }, (pedido) => this.mandar(pedido));
  }

  /** Vuelve a mandar con la misma clave: si ya estaba, responde la venta; si no, se guarda una sola vez. */
  comprobar(): Promise<Venta> | null {
    // Con el carrito vaciado línea por línea no hay nada nuevo que mandar: se comprueba lo enviado.
    const esLaMisma = this.entorno.lineas().length > 0 && !this.impedimento();
    if (this.ultimo && esLaMisma) return this.registrar(this.ultimo);
    const { pendiente } = this.intento;
    return pendiente && this.intento.enviar(pendiente, (pedido) => this.mandar(pedido));
  }

  /** Lo que impide registrar lo de la pantalla mientras la venta anterior siga sin confirmar. */
  impedimento(): string | null {
    const { pendiente, yaGuardada } = this.intento;
    return (!yaGuardada && pendiente && this.entorno.otraVenta?.(pendiente.cuerpo)) || null;
  }

  /** Pide a quien autoriza su aprobación de lo que el servidor reclamó, ligada a esta venta. */
  async pedirAutorizacion(accion: AccionConMonto, credenciales: Credenciales): Promise<AutorizacionConcedida | null> {
    const cajaId = this.cajaId();
    const intento = this.intento.actual;
    if (!cajaId || !intento) return null;
    const monto = centavosATexto(this.montoDe(accion));
    const hashDeOperacion = await hashDeLaOperacion({ accion, cajaId, referencia: intento.clave, monto });
    const { usuario, contrasena } = credenciales;
    const solicitud = { cajaId, accion, monto, hashDeOperacion, usuario, contrasena };
    const concedida = await apiAutorizaciones.solicitar(solicitud);
    intento.autorizaciones[accion] = concedida.autorizacionId;
    return concedida;
  }

  /** Lo que se va a vender, para que quien autoriza un lote vencido vea qué autoriza. */
  salidaConVencidos(): SalidaConVencidos | null {
    const cajaId = this.cajaId();
    const intento = this.intento.actual;
    if (!cajaId || !intento) return null;
    const lineas = lineasPedidas(this.entorno.lineas());
    const clienteId = this.ultimo?.clienteId || null;
    return { tipo: 'venta', cajaId, claveDeIdempotencia: intento.clave, clienteId, lineas };
  }

  async autorizarLoteVencido(credenciales: CredencialesDeVencido): Promise<AutorizacionConcedida | null> {
    const salida = this.salidaConVencidos();
    const intento = this.intento.actual;
    if (salida?.tipo !== 'venta' || !intento) return null;
    const { concedida, ...vencido } = await autorizarVencido(salida.cajaId, salida, credenciales);
    intento.vencido = vencido;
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
    const intento = this.intento.actual;
    if (!intento) return;
    if (accion !== 'vender_lote_vencido') delete intento.autorizaciones[accion];
    else intento.vencido = null;
  }

  olvidar(): void {
    this.ultimo = null;
    this.intento.olvidar();
  }

  private cajaId(): string | null {
    const elegida = this.entorno.cajaId();
    return elegida && this.intento.cajaId(elegida);
  }

  private mandar(venta: VentaPedida): Promise<Venta> {
    if (this.entorno.enviar) return this.entorno.enviar(venta);
    // Por el cuerpo y no por lo que está en pantalla: así se comprueba bien una venta retomada tras recargar.
    if ('nombreDelConsumidorFinal' in venta) return apiFacturaElectronica.registrar(venta);
    return apiVentas.registrar(venta);
  }
}
