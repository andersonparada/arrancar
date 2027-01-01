import { CAUSA_DE_MERMA } from '../../dominio/ajuste.js';
import { conSoporteDeLaLinea } from '../../dominio/soporte-de-faltante.js';
import { deCentavosEnteros } from '../../dominio/decimales.js';
import type { EstadoDeAjuste } from '../../dominio/ajuste.js';
import {
  costoPorFacturarDe,
  estadoDeLaFactura,
  razonParaNoFacturar,
  sinDebitoFiscal,
  type EstadoDeFactura,
  type RazonSinFactura,
} from '../../dominio/factura-del-faltante.js';
import type { CostoDeFaltante, LineaConFactura } from '../puertos/soporte-y-factura.js';

export interface FacturaDeLineaDto {
  estado: EstadoDeFactura;
  serieFel: string | null;
  numeroFel: string | null;
  autorizacionFel: string | null;
  /** En qué se apoya «No se factura»; sin `costos.ver` no dice que es por costo cero. */
  porque: RazonSinFactura | null;
  motivo: string | null;
  resueltaEn: string | null;
  resueltaPorNombre: string | null;
}

/** Lo que cada línea dice de su soporte y su factura. */
export interface SoporteYFacturaDeLineaDto {
  soporteFecha: string | null;
  /** El `orden` de las otras líneas del mismo ajuste que usan el mismo archivo. */
  comparteArchivoCon: number[];
  admiteNoFacturarse: boolean;
  /** Texto con 2 decimales; nulo sin `costos.ver` o si no hay nada que facturar. */
  costoPorFacturar: string | null;
  factura: FacturaDeLineaDto;
}

/** Lo que el ajuste dice del IVA y de sus faltantes. */
export interface SoporteYFacturaDeAjusteDto {
  generaDebitoFiscal: boolean;
  sinDatosFiscales: boolean;
  facturasPendientes: number;
  /** Cuántos faltantes quedaron con y sin soporte; nulos mientras no se aprueba. */
  faltantesConSoporte: number | null;
  faltantesSinSoporte: number | null;
}

export interface ContextoDeLaLinea {
  estadoDelAjuste: EstadoDeAjuste;
  regimenDeIva: string | null;
  /** Solo para las líneas marcadas de un ajuste aprobado. */
  costo: CostoDeFaltante | undefined;
  lineas: readonly LineaConFactura[];
}

export interface RespuestaGuardada {
  motivo: string | null;
  resueltaEn: Date | null;
  resueltaPorNombre: string | null;
}

const porResponder = (linea: LineaConFactura, contexto: ContextoDeLaLinea): boolean =>
  linea.requiereFactura && contexto.estadoDelAjuste === 'aprobado' && !contexto.costo?.corregidoPorCompleto;

function comparteCon(linea: LineaConFactura, lineas: readonly LineaConFactura[]): number[] {
  if (!linea.soporteArchivoId) return [];
  return lineas
    .filter((otra) => otra.id !== linea.id && otra.soporteArchivoId === linea.soporteArchivoId)
    .map((otra) => otra.orden);
}

/** Sin contar el costo cero, que solo ve quien tiene permiso: lo suma `segunLosCostos`. */
function admiteSinMirarElCosto(linea: LineaConFactura, contexto: ContextoDeLaLinea): boolean {
  if (!porResponder(linea, contexto)) return false;
  const razon = razonParaNoFacturar({
    regimenDeIva: contexto.regimenDeIva,
    causa: linea.causa,
    conSoporte: linea.conSoporte === true,
    sinCostoComprobado: false,
  });
  return razon !== null;
}

function facturaDe(
  linea: LineaConFactura,
  contexto: ContextoDeLaLinea,
  respuesta: RespuestaGuardada,
): FacturaDeLineaDto {
  const { costo, estadoDelAjuste } = contexto;
  const { serieFel, numeroFel, autorizacionFel, sinFacturaPor: porque } = linea;
  const estado = estadoDeLaFactura({
    estadoDelAjuste,
    requiereFactura: linea.requiereFactura,
    resolucion: linea.resolucion,
    sinFacturaPor: linea.sinFacturaPor,
    corregidoPorCompleto: costo?.corregidoPorCompleto ?? false,
    sinCostoPorFacturar: costo !== undefined && costoPorFacturarDe(costo) === 0n,
  });
  const fel = { serieFel, numeroFel, autorizacionFel };
  return {
    estado,
    ...fel,
    porque,
    motivo: respuesta.motivo,
    resueltaEn: respuesta.resueltaEn?.toISOString() ?? null,
    resueltaPorNombre: respuesta.resueltaPorNombre,
  };
}

export function soporteYFacturaDeLinea(
  linea: LineaConFactura,
  contexto: ContextoDeLaLinea,
  respuesta: RespuestaGuardada,
): SoporteYFacturaDeLineaDto {
  const { costo } = contexto;
  const conCosto = porResponder(linea, contexto) && costo !== undefined;
  return {
    soporteFecha: linea.soporteFecha,
    comparteArchivoCon: comparteCon(linea, contexto.lineas),
    admiteNoFacturarse: admiteSinMirarElCosto(linea, contexto),
    costoPorFacturar: conCosto ? deCentavosEnteros(costoPorFacturarDe(costo)) : null,
    factura: facturaDe(linea, contexto, respuesta),
  };
}

export function soporteYFacturaDeAjuste(
  contexto: Pick<ContextoDeLaLinea, 'estadoDelAjuste' | 'regimenDeIva' | 'lineas'>,
  facturas: readonly SoporteYFacturaDeLineaDto[],
): SoporteYFacturaDeAjusteDto {
  const { estadoDelAjuste, regimenDeIva, lineas } = contexto;
  const aprobado = estadoDelAjuste === 'aprobado' || estadoDelAjuste === 'anulado';
  // La merma normal no pide acta: no cuenta como faltante con ni sin soporte.
  const conSuSoporte = lineas.filter((l) => l.causa !== CAUSA_DE_MERMA);
  const soportes = conSuSoporte.map((l) => l.conSoporte ?? (aprobado ? conSoporteDeLaLinea(l) : null));
  const cuantos = (valor: boolean) => (aprobado ? soportes.filter((s) => s === valor).length : null);
  return {
    generaDebitoFiscal: !sinDebitoFiscal(regimenDeIva),
    sinDatosFiscales: regimenDeIva === null,
    facturasPendientes: facturas.filter((linea) => linea.factura.estado === 'pendiente').length,
    faltantesConSoporte: cuantos(true),
    faltantesSinSoporte: cuantos(false),
  };
}

/** Quien tiene `costos.ver` ve además que una línea sin costo admite «No se factura»; quien no, ni el costo ni la razón. */
export function lineaSegunLosCostos<T extends SoporteYFacturaDeLineaDto>(linea: T, verCostos: boolean): T {
  if (verCostos) {
    const sinCosto = linea.costoPorFacturar === '0.00';
    return { ...linea, admiteNoFacturarse: linea.admiteNoFacturarse || sinCosto };
  }
  const porque = linea.factura.porque === 'sin_costo' ? null : linea.factura.porque;
  return { ...linea, costoPorFacturar: null, factura: { ...linea.factura, porque } };
}

export interface DestinoDeLinea {
  ajusteId: string;
  lineaId: string;
}

/** Completar el soporte: el archivo llega con la solicitud o se subió antes; lo que no llegue se conserva. */
export interface SolicitudDeCompletarSoporte extends DestinoDeLinea {
  soporteNumero: string | null;
  soporteFecha: string | null;
  archivo?: { contenido: Buffer; nombre: string | null };
  soporteArchivoId?: string | null;
}

export interface SolicitudDeDejarSinSoporte extends DestinoDeLinea {
  motivo: string;
  /** Aplica a todas las líneas del ajuste que usan el mismo archivo. */
  tambienLasQueLoComparten: boolean;
}

export interface SolicitudDeCorregirSoporte extends SolicitudDeDejarSinSoporte {
  soporteNumero: string | null;
  soporteFecha: string | null;
  /** Nulo conserva el archivo actual; si no, uno que la misma persona subió antes. */
  soporteArchivoId: string | null;
}

export interface SolicitudDeSinFactura {
  ajusteId: string;
  lineas: string[];
  motivo: string;
}

/** «Facturado»: con los tres datos vacíos las líneas vuelven a «Pendiente». */
export interface SolicitudDeFactura {
  ajusteId: string;
  lineas: string[];
  serieFel: string | null;
  numeroFel: string | null;
  autorizacionFel: string | null;
  /** Obligatorio solo si cambia o vacía una respuesta. */
  motivo: string | null;
}

export interface SolicitudDeSoportePorAprobar extends DestinoDeLinea {
  soporteNumero: string | null;
  soporteFecha: string | null;
}
