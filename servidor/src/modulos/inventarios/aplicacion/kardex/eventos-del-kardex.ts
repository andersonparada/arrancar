import type { MovimientoDelKardex } from '../../dominio/costeo/movimientos-del-kardex.js';
import { deDiezmilesimas } from '../../dominio/decimales.js';
import { ivaNoAcreditableDelTramo } from '../../dominio/linea-de-compra.js';
import {
  CostoRecalculado,
  DocumentoDeInventarioAnulado,
  EntradaRegistrada,
  SalidaEspecialRegistrada,
  SalidaRegistrada,
  TrasladoRegistrado,
} from '../../dominio/eventos.js';
import type { ArticuloParaMovimiento } from '../puertos/catalogos-del-kardex.js';
import type { DocumentoGuardado } from '../puertos/repositorio-de-documentos.js';
import type { DiferenciaDeRepartoGuardado, DiferenciaDeSalida } from './recalculador-de-articulo.js';

export interface DatosParaEventos {
  empresaId: string;
  documento: DocumentoGuardado;
  movimientos: readonly MovimientoDelKardex[];
  articulos: ReadonlyMap<string, ArticuloParaMovimiento>;
  /** Lo que cada línea del libro dice del puente; solo en recepciones y devoluciones a proveedor. */
  lineasDeCompra?: ReadonlyMap<string, LineaEnElPuente>;
}

export interface LineaEnElPuente {
  enPuente?: boolean;
  conceptoId?: string;
  costoCentavos?: bigint;
  ivaNoAcreditableCentavos?: bigint;
  /** Lo que la línea ya tenía aplicado antes de este documento. */
  aplicadoCentavos?: bigint;
}

const magnitud = (valor: bigint): bigint => (valor < 0n ? -valor : valor);

/** Lo que un renglón sin línea del libro dice de ella. */
const SIN_LINEA = { lineaEnPuente: null, conceptoDeGastoId: null, ivaNoAcreditableCentavos: 0 };

/** El IVA no acreditable del renglón; lo que está en el puente no lo lleva aparte. */
function ivaDelRenglon(linea: LineaEnElPuente, tramo: { desde: bigint; monto: bigint }): number {
  const { enPuente, costoCentavos = 0n, ivaNoAcreditableCentavos } = linea;
  if (enPuente) return 0;
  return Number(ivaNoAcreditableDelTramo({ costoCentavos, ivaNoAcreditableCentavos }, tramo));
}

/** Lo que cada renglón dice de su línea del libro; el IVA no acreditable se acumula entre renglones de una línea. */
function datosDeLasLineas({ movimientos, lineasDeCompra }: DatosParaEventos) {
  const aplicado = new Map<string, bigint>();
  return movimientos.map((movimiento) => {
    const id = movimiento.lineaDeCompraId ?? '';
    const linea = lineasDeCompra?.get(id);
    if (!linea) return SIN_LINEA;
    const desde = aplicado.get(id) ?? linea.aplicadoCentavos ?? 0n;
    const monto = magnitud(movimiento.costoTotal);
    aplicado.set(id, desde + monto);
    return {
      lineaEnPuente: linea.enPuente ?? null,
      conceptoDeGastoId: linea.conceptoId ?? null,
      ivaNoAcreditableCentavos: ivaDelRenglon(linea, { desde, monto }),
    };
  });
}

export function comunes(datos: DatosParaEventos) {
  const { empresaId, documento, movimientos, articulos } = datos;
  const deLasLineas = datosDeLasLineas(datos);
  return {
    empresaId,
    documentoId: documento.id,
    clase: documento.clase,
    numero: documento.numero,
    fecha: documento.fecha,
    bodegaId: documento.bodegaId,
    renglones: movimientos.map((m, indice) => ({
      movimientoId: m.id,
      articuloId: m.articuloId,
      tipoDeInventario: m.tipoDeInventario ?? articulos.get(m.articuloId)?.tipoDeInventario ?? '',
      cantidad: deDiezmilesimas(magnitud(m.cantidad)),
      costoCentavos: Number(magnitud(m.costoTotal)),
      lineaDeCompraId: m.lineaDeCompraId ?? null,
      ...deLasLineas[indice]!,
    })),
  };
}

/** El evento de una entrada manual; con donación recibida lleva el valor razonable para que Contabilidad abone el ingreso. */
export function eventoDeEntrada(datos: DatosParaEventos): EntradaRegistrada {
  const { documento, movimientos } = datos;
  const esDonacion = documento.causa === 'donacion_recibida';
  const total = movimientos.reduce((suma, m) => suma + m.costoTotal, 0n);
  return new EntradaRegistrada({
    ...comunes(datos),
    documentoDeCompraId: null,
    causa: documento.causa ?? '',
    valorRazonableCentavos: esDonacion ? Number(total) : null,
  });
}

export function eventoDeSalida(datos: DatosParaEventos): SalidaRegistrada {
  const { documento } = datos;
  return new SalidaRegistrada({
    ...comunes(datos),
    destino: documento.destino ?? '',
    conceptoDeGastoId: documento.conceptoDeGastoId,
    localidadId: documento.localidadId,
    departamentoId: documento.departamentoId,
    activoFijoId: documento.activoFijoId,
    moduloDeDestino: documento.destino === 'otro_modulo' ? documento.moduloDeOrigen : null,
    referenciaDeDestino: documento.destino === 'otro_modulo' ? documento.documentoDeOrigenId : null,
  });
}

/** El evento de una salida especial (retiro, donación o muestra) con su marca de factura y la FEL anotada. */
export function eventoDeSalidaEspecial(datos: DatosParaEventos): SalidaEspecialRegistrada {
  const { documento } = datos;
  return new SalidaEspecialRegistrada({
    ...comunes(datos),
    causa: documento.causa ?? '',
    requiereFactura: documento.requiereFactura,
    serieFel: documento.serieFel,
    numeroFel: documento.numeroFel,
    autorizacionFel: documento.autorizacionFel,
  });
}

/** El evento de un traslado: sin dinero, con lo que salió y si ya está en el destino. */
export function eventoDeTraslado(
  datos: Omit<DatosParaEventos, 'documento'> & { salida: DocumentoGuardado },
): TrasladoRegistrado {
  const { empresaId, salida, movimientos, articulos } = datos;
  return new TrasladoRegistrado({
    empresaId,
    documentoId: salida.id,
    numero: salida.numero,
    fecha: salida.fecha,
    bodegaDeOrigenId: salida.bodegaId!,
    bodegaDeDestinoId: salida.bodegaDeDestinoId!,
    enTransito: salida.estadoDeTraslado === 'en_transito',
    recibido: salida.estadoDeTraslado === 'recibido',
    renglones: movimientos.map((m) => ({
      articuloId: m.articuloId,
      tipoDeInventario: articulos.get(m.articuloId)?.tipoDeInventario ?? '',
      cantidad: deDiezmilesimas(magnitud(m.cantidad)),
    })),
  });
}

export function eventoDeAnulacion(empresaId: string, documento: DocumentoGuardado): DocumentoDeInventarioAnulado {
  const { id, clase, numero, fecha, moduloDeOrigen, destino } = documento;
  return new DocumentoDeInventarioAnulado({
    empresaId,
    documentoId: id,
    clase,
    numero,
    fecha,
    moduloDeOrigen,
    destino,
  });
}

/** El evento de un recálculo, solo si alguna salida cambió de costo o algún reparto de absorbido. */
export function eventoDeRecalculo(datos: {
  empresaId: string;
  causa: string;
  documentoId: string | null;
  diferencias: readonly DiferenciaDeSalida[];
  repartos?: readonly DiferenciaDeRepartoGuardado[];
}): CostoRecalculado | null {
  const { empresaId, causa, documentoId, diferencias, repartos = [] } = datos;
  if (diferencias.length === 0 && repartos.length === 0) return null;
  const resumidas = diferencias.map(({ movimientoId, documentoId: deLaSalida, diferenciaCentavos }) => ({
    movimientoId,
    documentoId: deLaSalida,
    diferenciaCentavos,
  }));
  const deRepartos = repartos.map(({ documentoId: deLaRebaja, ...reparto }) => ({
    documentoId: deLaRebaja,
    movimientoDeEntradaId: reparto.movimientoDeEntradaId,
    diferenciaAbsorbidoCentavos: reparto.diferenciaAbsorbidoCentavos,
    diferenciaAResultadosCentavos: reparto.diferenciaAResultadosCentavos,
  }));
  return new CostoRecalculado({ empresaId, causa, documentoId, diferencias: resumidas, repartos: deRepartos });
}
