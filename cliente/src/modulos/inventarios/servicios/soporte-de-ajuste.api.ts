import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { Ajuste, CausaDeAjuste } from './ajustes.api';

/** Lo que dice el servidor de la factura de un faltante; «Pendiente» lo deduce él. */
export type EstadoDeFactura = 'anotada' | 'pendiente' | 'no_se_factura' | 'no_aplica';
export type RazonSinFactura = 'sin_debito_fiscal' | 'causa_exceptuada' | 'sin_costo';

export interface FacturaDeLinea {
  estado: EstadoDeFactura;
  serieFel: string | null;
  numeroFel: string | null;
  autorizacionFel: string | null;
  porque: RazonSinFactura | null;
  motivo: string | null;
  resueltaEn: string | null;
  resueltaPorNombre: string | null;
}

/** Lo que cada línea dice de su soporte y su factura. */
export interface SoporteYFacturaDeLinea {
  soporteFecha: string | null;
  /** La posición (desde 1) de las otras líneas del ajuste que usan el mismo archivo. */
  comparteArchivoCon: number[];
  admiteNoFacturarse: boolean;
  /** Nulo sin `costos.ver` o si no hay nada que facturar. */
  costoPorFacturar: string | null;
  factura: FacturaDeLinea;
}

export interface SoporteYFacturaDeAjuste {
  generaDebitoFiscal: boolean;
  sinDatosFiscales: boolean;
  facturasPendientes: number;
  /** Nulos mientras el ajuste no se aprueba. */
  faltantesConSoporte: number | null;
  faltantesSinSoporte: number | null;
}

export interface LineaDestino {
  ajusteId: string;
  lineaId: string;
}

export interface NumeroDeSoporte {
  soporteNumero: string | null;
  soporteFecha: string | null;
}

export type SoporteConArchivo = NumeroDeSoporte & { soporteArchivoId: string | null };

export interface MotivoDelSoporte {
  motivo: string;
  tambienLasQueLoComparten: boolean;
}

export interface FacturaAAnotar {
  lineas: string[];
  serieFel: string | null;
  numeroFel: string | null;
  autorizacionFel: string | null;
  motivo: string | null;
}

export interface DebitoFiscal {
  generaDebitoFiscal: boolean;
  sinDatosFiscales: boolean;
}

const RUTA = '/inventarios/ajustes';
const deLaLinea = ({ ajusteId, lineaId }: LineaDestino) => `${RUTA}/${ajusteId}/lineas/${lineaId}`;

/** El soporte y la factura de los faltantes de un ajuste. */
export class ApiSoporteDeAjuste {
  constructor(private readonly http: ClienteHttp) {}

  /** Sube un archivo sin ligarlo todavía: se liga después, con su número, fecha y motivo. */
  guardarArchivo(ajusteId: string, archivo: File) {
    return this.http.subir<{ archivoId: string }>(`${RUTA}/${ajusteId}/soportes`, archivo);
  }

  completar(linea: LineaDestino, datos: SoporteConArchivo) {
    return this.http.reemplazar<Ajuste>(`${deLaLinea(linea)}/soporte-posterior`, datos);
  }

  corregir(linea: LineaDestino, datos: SoporteConArchivo & MotivoDelSoporte) {
    return this.http.crear<Ajuste>(`${deLaLinea(linea)}/corregir-soporte`, datos);
  }

  dejarSinSoporte(linea: LineaDestino, datos: MotivoDelSoporte) {
    return this.http.crear<Ajuste>(`${deLaLinea(linea)}/dejar-sin-soporte`, datos);
  }

  /** Número y fecha mientras el ajuste espera su aprobación. */
  anotarNumero(linea: LineaDestino, datos: NumeroDeSoporte) {
    return this.http.reemplazar<Ajuste>(`${deLaLinea(linea)}/soporte`, datos);
  }

  /** Causa y soporte de un faltante de un inventario físico, antes de aprobar. */
  corregirLineaDeConteo(linea: LineaDestino, datos: SoporteConArchivo & { causa: CausaDeAjuste; costoTotal: null }) {
    return this.http.reemplazar<Ajuste>(deLaLinea(linea), datos);
  }

  anotarFactura(ajusteId: string, datos: FacturaAAnotar) {
    return this.http.reemplazar<Ajuste>(`${RUTA}/${ajusteId}/factura`, datos);
  }

  noSeFactura(ajusteId: string, datos: { lineas: string[]; motivo: string }) {
    return this.http.reemplazar<Ajuste>(`${RUTA}/${ajusteId}/sin-factura`, datos);
  }

  debitoFiscal(fecha: string) {
    return this.http.obtener<DebitoFiscal>(`${RUTA}/debito-fiscal`, { fecha });
  }
}

export const apiSoporteDeAjuste = new ApiSoporteDeAjuste(clienteHttp);
