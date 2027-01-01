import type { LineaDeAjusteDto } from '../aplicacion/dto/ajuste.dto.js';
import type { SoporteYFacturaDeLineaDto } from '../aplicacion/dto/soporte-y-factura.dto.js';
import { deCentavosEnteros, deDiezmilesimas } from '../dominio/decimales.js';
import { conSoporteDeLaLinea } from '../dominio/soporte-de-faltante.js';
import type { CostoDeFaltante, LineaConFactura, RespuestaDeFactura } from '../aplicacion/puertos/soporte-y-factura.js';
import type { LineaDeAjusteGuardada } from '../aplicacion/puertos/repositorio-de-ajustes.js';
import type { KardexEnMemoria } from './dobles-del-kardex.js';

/** Lo que una línea en memoria gana al aprobarse y después. */
export type ExtrasDeLinea = Partial<RespuestaDeFactura> & {
  movimientoId?: string;
  conSoporte?: boolean | null;
  soporteCompletadoEl?: string | null;
  origenConSoporte?: boolean | null;
};

/** Lo mismo que la consulta de la base, con el kardex en memoria; los repartos los pone la prueba. */
export async function costosEnMemoria(
  kardex: KardexEnMemoria,
  lineas: readonly LineaConFactura[],
  repartos: ReadonlyMap<string, bigint> = new Map(),
): Promise<Map<string, CostoDeFaltante>> {
  const costos = new Map<string, CostoDeFaltante>();
  for (const linea of lineas) {
    const faltante = kardex.movimientos.find((m) => m.id === linea.movimientoId);
    if (!faltante || linea.cantidad >= 0n) continue;
    const devueltos = kardex.movimientos.filter(
      (m) => m.vigente && m.tipo === 'entrada' && m.movimientoDeOrigenId === faltante.id,
    );
    const devuelta = devueltos.reduce((suma, m) => suma + m.cantidad, 0n);
    costos.set(linea.id, {
      corregidoPorCompleto: devuelta >= -linea.cantidad,
      cantidadDelFaltante: -linea.cantidad,
      cantidadQueFalta: devuelta >= -linea.cantidad ? 0n : -linea.cantidad - devuelta,
      costoQueFalta: devueltos.reduce((resta, m) => resta - m.costoTotal, -faltante.costoTotal),
      repartosVigentes: repartos.get(faltante.id) ?? 0n,
    });
  }
  return costos;
}

const SIN_EXTRAS = {
  movimientoId: null,
  conSoporte: null,
  facturaResolucion: null,
  serieFel: null,
  numeroFel: null,
  autorizacionFel: null,
  sinFacturaPor: null,
  origenConSoporte: null,
};

export function lineaConFacturaEnMemoria(linea: LineaDeAjusteGuardada, extra: ExtrasDeLinea = {}): LineaConFactura {
  const { facturaResolucion, ...resto } = { ...SIN_EXTRAS, ...extra };
  const { movimientoId, conSoporte, serieFel, numeroFel, autorizacionFel, sinFacturaPor, origenConSoporte } = resto;
  const datos = { movimientoId, conSoporte, serieFel, numeroFel, autorizacionFel, sinFacturaPor, origenConSoporte };
  return { ...linea, ...datos, resolucion: facturaResolucion };
}

export function respuestaEnMemoria(extra: ExtrasDeLinea = {}) {
  return {
    motivo: extra.motivoSinFactura ?? null,
    resueltaEn: extra.facturaResueltaEn ?? null,
    resueltaPorNombre: extra.facturaResueltaPor ?? null,
  };
}

export function lineaDtoEnMemoria(
  l: LineaDeAjusteGuardada,
  kardex: KardexEnMemoria,
): Omit<LineaDeAjusteDto, keyof SoporteYFacturaDeLineaDto> {
  const articulo = kardex.articulosDelCatalogo.get(l.articuloId);
  return {
    id: l.id,
    articuloId: l.articuloId,
    articuloCodigo: articulo?.codigo ?? '',
    articuloNombre: articulo?.nombre ?? '',
    loteId: l.loteId,
    loteCodigo: null,
    cantidad: deDiezmilesimas(l.cantidad),
    unidadBaseNombre: 'Libra',
    causa: l.causa,
    movimientoDeOrigenId: l.movimientoDeOrigenId,
    soporteNumero: l.soporteNumero,
    tieneArchivo: l.soporteArchivoId !== null,
    conSoporte: conSoporteDeLaLinea(l),
    costoTotal: l.costoTotal === null ? null : deCentavosEnteros(l.costoTotal),
    requiereFactura: l.requiereFactura,
    ivaPorConfirmar: false,
    observacion: l.observacion,
  };
}
