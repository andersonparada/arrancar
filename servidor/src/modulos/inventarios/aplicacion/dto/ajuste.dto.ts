import type { CausaDeAjuste, EstadoDeAjuste, OrigenDeAjuste } from '../../dominio/ajuste.js';
import type { RespaldoDeMargen } from '../../dominio/margen-de-merma.js';
import type { SinMermaPor } from '../../dominio/merma.js';
import type { VistaDelKardex } from './documento.dto.js';
import {
  lineaSegunLosCostos,
  type SoporteYFacturaDeAjusteDto,
  type SoporteYFacturaDeLineaDto,
} from './soporte-y-factura.dto.js';

/** Una línea de un ajuste. Sin `costos.ver`, `costoTotal` va en `null` (INV-A7). */
export interface LineaDeAjusteDto extends SoporteYFacturaDeLineaDto {
  id: string;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  loteId: string | null;
  loteCodigo: string | null;
  /** Con signo y 4 decimales, en la unidad base: negativa es faltante. */
  cantidad: string;
  unidadBaseNombre: string;
  causa: CausaDeAjuste;
  /** La salida que corrige un error de registro (V-6). */
  movimientoDeOrigenId: string | null;
  soporteNumero: string | null;
  tieneArchivo: boolean;
  /** Si el faltante tiene soporte (número y archivo); `null` en un sobrante. */
  conSoporte: boolean | null;
  costoTotal: string | null;
  requiereFactura: boolean;
  /** Merma normal de un perecedero; con soporte, ya hay acta. */
  ivaPorConfirmar: boolean;
  observacion: string | null;
}

/** Con qué se separó la merma normal de un artículo; las cantidades, con 4 decimales. */
export interface CalculoDeMermaDto {
  articuloId: string;
  articuloNombre: string;
  unidadNombre: string;
  /** Con 3 decimales, sobre lo vendido. */
  porcentaje: string;
  /** Nulo si no había conteo anterior. */
  conteoAnterior: { numero: number; fecha: string } | null;
  vendido: string;
  falto: string;
  tope: string;
  sinMermaPor: SinMermaPor | null;
  /** El margen usado: para decir qué venció y cuándo. */
  respaldo: RespaldoDeMargen;
  valeHasta: string;
}

export interface AjusteDto extends SoporteYFacturaDeAjusteDto {
  id: string;
  numero: number;
  fecha: string;
  bodegaId: string;
  bodegaNombre: string;
  origen: OrigenDeAjuste;
  /** El conteo físico del que nació, si nació de uno. */
  conteoId: string | null;
  estado: EstadoDeAjuste;
  observaciones: string | null;
  aprobadoEn: string | null;
  /** Quien lo aprobó (en una venta anulada, quien autorizó la anulación). */
  aprobadoPorNombre: string | null;
  /** Cuando una sola persona anuló la venta y autorizó, o registró el ajuste o la pérdida y lo aprobó sola. */
  autoaprobada: boolean;
  /** La aprobó el dueño nombrado que la había registrado, sin otra persona. */
  aprobadoPorElDueno: boolean;
  rechazadoEn: string | null;
  motivoDeRechazo: string | null;
  motivoDeAnulacion: string | null;
  /** El documento del kardex que generó al aprobarse. */
  documentoId: string | null;
  /** Si alguna línea exige emitir factura (§6.8). */
  requiereFactura: boolean;
  /** Recomendaciones que no impiden guardar (por ejemplo, el faltante sin soporte). */
  avisos: string[];
  /** Vacío si ningún artículo faltante tenía porcentaje. */
  mermas: CalculoDeMermaDto[];
  lineas: LineaDeAjusteDto[];
}

export interface FiltrosDeAjustes {
  estado?: EstadoDeAjuste;
  bodegaId?: string;
  desde?: string;
  hasta?: string;
  /** Solo los que tienen algún faltante «Pendiente» de factura. */
  factura?: 'pendiente';
}

/** Una línea de la solicitud: la cantidad va con signo y como texto, en la unidad escrita (la base si no se indica). */
export interface LineaDeAjusteSolicitada {
  articuloId: string;
  loteId: string | null;
  cantidad: string;
  unidadId: string | null;
  causa: CausaDeAjuste;
  movimientoDeOrigenId: string | null;
  soporteNumero: string | null;
  soporteFecha?: string | null;
  /** Solo en un sobrante: su costo total, para cuando no hay ninguna entrada de referencia. */
  costoTotal: string | null;
  observacion: string | null;
}

export interface SolicitudDeAjuste {
  fecha: string;
  bodegaId: string;
  observaciones: string | null;
  lineas: LineaDeAjusteSolicitada[];
}

/** Quién mira: además de lo del kardex, si tiene el permiso de aprobar (para el ajuste que no pide aprobación). */
export interface VistaDelAjuste extends VistaDelKardex {
  puedeAprobar: boolean;
}

/** Sin `costos.ver`, el ajuste solo lleva cantidades. */
export function ajusteSegunLaVista(ajuste: AjusteDto, vista: VistaDelKardex): AjusteDto {
  const lineas = ajuste.lineas.map((linea) => lineaSegunLosCostos(linea, vista.verCostos));
  if (vista.verCostos) return { ...ajuste, lineas };
  return { ...ajuste, lineas: lineas.map((linea) => ({ ...linea, costoTotal: null })) };
}

export interface SolicitudDeRechazo {
  ajusteId: string;
  motivo: string;
}

export interface SolicitudDeSoporte {
  ajusteId: string;
  lineaId: string;
  contenido: Buffer;
  nombre: string | null;
}

/** Lo que cambia quien aprueba un ajuste de conteo en una de sus líneas. */
export interface SolicitudDeCorreccionDeLinea {
  ajusteId: string;
  lineaId: string;
  causa: CausaDeAjuste;
  soporteNumero: string | null;
  /** Si no se mandan, se conservan los que la línea tenga. */
  soporteFecha?: string | null;
  soporteArchivoId?: string | null;
  /** Solo en un sobrante: su costo total. */
  costoTotal: string | null;
}
