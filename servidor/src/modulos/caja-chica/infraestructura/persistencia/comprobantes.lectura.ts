import { and, eq } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { disputasDeAnulacion } from '../../../libro-de-compras/infraestructura/persistencia/disputas-de-anulacion.tablas.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import type { Comprobante } from '../../dominio/comprobantes.js';
import type { SeguimientoDelDocumento } from '../../dominio/documento-anulado.js';
import { comprobantes } from './comprobantes.tablas.js';
import { reposicionComprobantes } from './reposicion-comprobantes.tablas.js';
import { reposiciones } from './reposiciones.tablas.js';

/** Un comprobante con lo del libro y la reposición vigente, tal como lo devuelve la consulta de `comprobantesConSuContexto`. */
export interface FilaDeComprobante {
  comprobante: typeof comprobantes.$inferSelect;
  documento: {
    tipo: string;
    serie: string | null;
    numero: string;
    nombreEmisor: string;
    fechaEmision: string;
    total: string;
    enElLibro: boolean;
    motivoFueraDelLibro: string | null;
  } | null;
  /** La disputa abierta del documento en el libro, si la hay (CC-12): de ahí sale «en disputa». */
  disputa: { motivo: string; pruebaDePago: string; periodoLimite: string } | null;
  reposicionNumero: number | null;
}

const columnasDeContexto = {
  documento: {
    tipo: documentos.tipo,
    serie: documentos.serie,
    numero: documentos.numero,
    nombreEmisor: documentos.nombreEmisor,
    fechaEmision: documentos.fechaEmision,
    total: documentos.total,
    enElLibro: documentos.muestraEnReportesSat,
    motivoFueraDelLibro: documentos.motivoFueraDelLibro,
  },
  disputa: {
    motivo: disputasDeAnulacion.motivo,
    pruebaDePago: disputasDeAnulacion.pruebaDePago,
    periodoLimite: disputasDeAnulacion.periodoLimite,
  },
  reposicionNumero: reposiciones.numero,
};

/**
 * La consulta base de los comprobantes: une el documento del libro (nombre, serie, número, total y si está en el libro)
 * y la reposición vigente, si la hay. Quien la usa agrega `where` y orden.
 */
export function comprobantesConSuContexto() {
  return transaccionEnCurso()
    .select({ comprobante: comprobantes, ...columnasDeContexto })
    .from(comprobantes)
    .leftJoin(documentos, eq(documentos.id, comprobantes.documentoDeCompraId))
    .leftJoin(
      disputasDeAnulacion,
      and(
        eq(disputasDeAnulacion.documentoId, comprobantes.documentoDeCompraId),
        eq(disputasDeAnulacion.situacion, 'abierta'),
      ),
    )
    .leftJoin(
      reposicionComprobantes,
      and(eq(reposicionComprobantes.comprobanteId, comprobantes.id), eq(reposicionComprobantes.vigente, true)),
    )
    .leftJoin(reposiciones, eq(reposiciones.id, reposicionComprobantes.reposicionId));
}

/** Lo del comprobante que es dinero, fechas y el documento del libro. */
function datosDelDocumento(c: FilaDeComprobante['comprobante']) {
  return {
    id: c.id,
    fondoId: c.fondoId,
    clase: c.clase,
    estado: c.estado,
    fecha: c.fecha,
    montoCentavos: aCentavos(c.monto),
    resta: c.resta,
    esNotaDeCredito: c.esNotaDeCredito,
    documentoDeCompraId: c.documentoDeCompraId,
    documentoAfectadoId: c.documentoAfectadoId,
    proveedorId: c.proveedorId,
    conActivoFijo: c.conActivoFijo,
  };
}

/** Las marcas del comprobante: retención, tope, bancarización y quién lo asignó o anuló. */
function marcasDelComprobante(c: FilaDeComprobante['comprobante']) {
  return {
    conRetencion: c.conRetencion,
    montoRetenidoCentavos: aCentavos(c.montoRetenido),
    motivoConRetencion: c.motivoConRetencion,
    sobreElTope: c.sobreElTope,
    motivoSobreElTope: c.motivoSobreElTope,
    sinBancarizar: c.sinBancarizar,
    valeProvisionalId: c.valeProvisionalId,
    destinoDelFaltante: c.destinoDelFaltante,
    asignadoEn: c.asignadoEn?.toISOString() ?? null,
    asignadoPor: c.asignadoPor,
    motivoDeAnulacion: c.motivoDeAnulacion,
    motivoDocumentoAnulado: c.motivoDocumentoAnulado,
  };
}

/** Lo propio del vale de gasto. */
function datosDelVale(c: FilaDeComprobante['comprobante']) {
  return {
    numero: c.numero,
    anioDeNumero: c.anioDeNumero,
    descripcion: c.descripcion,
    pagadoA: c.pagadoA,
    conceptoDeGastoId: c.conceptoDeGastoId,
    motivoSinDocumento: c.motivoSinDocumento,
  };
}

/** El último día del período con crédito: hasta ahí se puede tomar el crédito si se aclara. */
function ultimoDiaDelPeriodo(periodoLimite: string): string {
  const [anio, mes] = periodoLimite.split('-').map(Number) as [number, number];
  const dia = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return `${periodoLimite.slice(0, 8)}${String(dia).padStart(2, '0')}`;
}

/** El seguimiento del documento anulado por su emisor, si lo hay; «en disputa» sale de la disputa abierta del libro. */
function aSeguimiento(fila: FilaDeComprobante): SeguimientoDelDocumento | null {
  const { comprobante: c } = fila;
  if (c.situacionDelDocumento === null) return null;
  const disputa = c.situacionDelDocumento === 'por_resolver' ? fila.disputa : null;
  return {
    situacion: disputa ? 'en_disputa' : c.situacionDelDocumento,
    salida: c.salidaDelDocumento,
    documentoAnuladoId: c.documentoAnuladoId,
    motivoDeLaResolucion: c.motivoDeLaResolucion,
    montoCentavos: c.montoDeLaSalida === null ? null : aCentavos(c.montoDeLaSalida),
    destino: c.destinoDeLaSalida,
    disputa: disputa && {
      motivo: disputa.motivo,
      prueba: disputa.pruebaDePago,
      hasta: ultimoDiaDelPeriodo(disputa.periodoLimite),
    },
  };
}

const aDocumento = (documento: NonNullable<FilaDeComprobante['documento']>) => ({
  tipo: documento.tipo,
  serie: documento.serie,
  numero: documento.numero,
  proveedorNombre: documento.nombreEmisor,
  fechaEmision: documento.fechaEmision,
  totalCentavos: aCentavos(documento.total),
  enElLibro: documento.enElLibro,
  motivoFueraDelLibro: documento.motivoFueraDelLibro,
});

/** La fila de la consulta como el comprobante del dominio. */
export function aComprobante(fila: FilaDeComprobante): Comprobante {
  const { comprobante, documento, reposicionNumero } = fila;
  return {
    ...datosDelDocumento(comprobante),
    ...marcasDelComprobante(comprobante),
    ...datosDelVale(comprobante),
    seguimiento: aSeguimiento(fila),
    reposicionNumero,
    documento: documento && aDocumento(documento),
  };
}
