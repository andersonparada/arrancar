import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { SustitutaEscrita } from '../composables/factura-electronica/rechazada';
import type { AnulacionesPasadas } from '../composables/factura-electronica/anulaciones-pasadas';
import type { Venta, VentaPedida } from './ventas.api';

export type EstadoDeFacturaElectronica =
  | 'pedido'
  | 'certificando'
  | 'requiere_atencion'
  | 'rechazada'
  | 'rechazada_por_la_sat'
  | 'certificada'
  | 'sin_factura_valida'
  | 'sin_factura';

export type ClaseDeReceptor = 'nit' | 'cui' | 'cf';

export interface ReceptorDeFactura {
  clase: ClaseDeReceptor;
  identificacion: string;
  nombre: string;
}

/** La factura de una venta con certificador, tal como la describe el servidor. */
export interface FacturaElectronica {
  estado: EstadoDeFacturaElectronica;
  explicacion: string | null;
  documento: { serie: string; numero: string; autorizacion: string } | null;
  esDePractica: boolean;
  tienePdf: boolean;
  tieneXml: boolean;
  receptor: ReceptorDeFactura;
  acciones: {
    corregir: boolean;
    emitirConFechaDeHoy: boolean;
    anular: boolean;
    sustituir?: boolean;
    registrarSustituta?: boolean;
    cerrarSinFactura?: boolean;
  };
  /** La anulación pedida al certificador, si se pidió alguna; `porQueFalta` dice el rechazo o lo que queda pendiente. */
  anulacion?: {
    estado: EstadoDeLaAnulacion;
    porQueFalta: string | null;
    /** Por qué no va a avanzar sola mientras se espera a la SAT. */
    atasco?: { explicacion: string; anuladaEnLaSat: boolean };
    /** La que la SAT no aceptó y nadie ha marcado como vista. */
    porEntender?: true;
  } | null;
  /** Se puede devolver de ella (el permiso se revisa aparte). */
  puedeDevolver?: boolean;
  /** La nota de crédito pedida que no terminó. */
  devolucion?: {
    estado: 'en_tramite' | 'por_completar' | 'rechazado';
    porQueFalta: string | null;
    atasco?: { explicacion: string; anuladaEnLaSat: boolean };
    /** Rechazada que todavía se puede descartar, o la que ya se descartó. */
    descartable?: true;
    descartada?: true;
  } | null;
  /** Las notas de crédito ya certificadas. */
  notas?: NotaCertificada[];
}

export interface NotaCertificada {
  tramiteId: string;
  documento: string;
  tienePdf: boolean;
  tieneXml: boolean;
}

export type EstadoDeLaAnulacion = 'en_tramite' | 'esperando_confirmacion' | 'por_completar' | 'hecho' | 'rechazado';

export interface CorreccionDeFactura {
  receptor?: { clase: ClaseDeReceptor; identificacion: string | null; nombre: string | null };
  conFechaDeHoy: boolean;
}

export interface CierrePedido {
  motivo: string;
  /** El archivo en base64. */
  constancia: string;
  nombre: string;
  autorizacionId: string;
}

export type TipoDeArchivo = 'pdf' | 'xml';
/** El mostrador lee solo lo que vendió quien pregunta; la ficha, con el permiso de ver ventas. */
export type DesdeDonde = 'mostrador' | 'ficha';

const VENTAS = '/cuentas-por-cobrar/ventas';

const rutaDe = (ventaId: string, desde: DesdeDonde) =>
  `/cuentas-por-cobrar/${desde === 'mostrador' ? 'mostrador/' : ''}ventas/${ventaId}/factura-electronica`;

export class ApiFacturaElectronica {
  constructor(private readonly http: ClienteHttp) {}

  registrar(venta: VentaPedida) {
    return this.http.crear<Venta>(`${VENTAS}/con-certificador`, venta);
  }

  anulacionesPasadas() {
    return this.http.obtener<AnulacionesPasadas>(
      '/cuentas-por-cobrar/factura-electronica/anulaciones-de-dias-anteriores',
    );
  }

  delMostrador(ventaId: string) {
    return this.http.obtener<FacturaElectronica>(rutaDe(ventaId, 'mostrador'));
  }

  /** El PDF para mostrarlo en un marco de la app e imprimirlo. */
  direccionParaImprimir(ventaId: string, desde: DesdeDonde): string {
    return `/api${rutaDe(ventaId, desde)}/pdf?para=imprimir`;
  }

  descargar(ventaId: string, tipo: TipoDeArchivo, desde: DesdeDonde) {
    return this.http.descargar(`${rutaDe(ventaId, desde)}/${tipo}`);
  }

  descargarNota(ventaId: string, tramiteId: string, tipo: TipoDeArchivo) {
    return this.http.descargar(`${VENTAS}/${ventaId}/notas-de-devolucion/${tramiteId}/${tipo}`);
  }

  /** La factura que reemplaza a la que la SAT rechazó, con los mismos datos. */
  sustituir(ventaId: string) {
    return this.http.crear<Venta>(`${VENTAS}/${ventaId}/sustituir-factura`, {});
  }

  /** La sustituta emitida fuera del sistema. */
  registrarSustituta(ventaId: string, datos: SustitutaEscrita) {
    return this.http.crear<Venta>(`${VENTAS}/${ventaId}/sustituta-externa`, datos);
  }

  cerrarSinFactura(ventaId: string, datos: CierrePedido) {
    return this.http.crear<Venta>(`${VENTAS}/${ventaId}/cerrar-sin-factura`, datos);
  }

  descargarConstanciaDelCierre(ventaId: string) {
    return this.http.descargar(`${VENTAS}/${ventaId}/constancia-del-cierre`);
  }

  /** «Entendido»: se vio que la SAT no aceptó la anulación. */
  entenderAnulacion(ventaId: string) {
    return this.http.crear<void>(`${VENTAS}/${ventaId}/anulacion-rechazada/entendido`, {});
  }

  descartarDevolucion(ventaId: string, datos: { motivo: string; mercaderiaEnBodega: boolean }) {
    return this.http.crear<void>(`${VENTAS}/${ventaId}/devolucion-rechazada/descartar`, datos);
  }

  corregir(ventaId: string, correccion: CorreccionDeFactura) {
    return this.http.crear<Venta>(`${VENTAS}/${ventaId}/corregir-factura`, correccion);
  }
}

export const apiFacturaElectronica = new ApiFacturaElectronica(clienteHttp);
