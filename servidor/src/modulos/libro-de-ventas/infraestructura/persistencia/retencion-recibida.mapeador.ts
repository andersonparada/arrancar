import { getTableColumns, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { ConstanciaRecibida } from '../../dominio/retenciones/constancia-recibida.js';
import type { RetencionRecibida } from '../../dominio/retenciones/retencion-recibida.js';
import type { constanciasRecibidas } from './constancias-recibidas.tablas.js';
import { retencionesRecibidas } from './retenciones-recibidas.tablas.js';

/** Subconsulta y no `join`, para que `for update` siga bloqueando solo la retención. */
const fechaDelDocumento = sql<string | null>`coalesce(${retencionesRecibidas.fechaDeSaldoInicial}, (
  select d.fecha_emision from libro_de_ventas.documentos d
  where d.id = libro_de_ventas.retenciones_recibidas.documento_id))::text`;

/** Las columnas con que todo lector trae una retención. */
export const COLUMNAS_DE_RETENCION = { ...getTableColumns(retencionesRecibidas), fechaDelDocumento };

export type FilaDeRetencion = typeof retencionesRecibidas.$inferSelect & { fechaDelDocumento: string | null };
export type FilaDeConstancia = typeof constanciasRecibidas.$inferSelect;

/** De la fila de PostgreSQL a la retención del dominio (dinero en centavos, porcentaje en centésimas). */
export function retencionDeFila(fila: FilaDeRetencion): RetencionRecibida {
  return {
    id: fila.id,
    empresaId: fila.empresaId,
    documentoId: fila.documentoId,
    clienteId: fila.clienteId,
    regla: fila.regla,
    impuesto: fila.impuesto,
    origen: fila.origen,
    referenciaDeSaldoInicial: fila.referenciaDeSaldoInicial,
    fechaDelDocumento: fila.fechaDelDocumento,
    base: aCentavos(fila.base),
    porcentaje: fila.porcentaje === null ? null : aCentavos(fila.porcentaje),
    montoPropuesto: aCentavos(fila.montoPropuesto),
    monto: aCentavos(fila.monto),
    montoAntesDeNotas: aCentavos(fila.montoAntesDeNotas),
    motivoDelAjuste: fila.motivoDelAjuste,
    esIndebida: fila.esIndebida,
    constanciaId: fila.constanciaId,
    periodoDeAplicacion: fila.periodoDeAplicacion,
    descontadaEn: fila.descontadaEn,
    cobroId: fila.cobroId,
    estado: fila.estado,
  };
}

/** De la retención del dominio a la fila que se inserta (la cuenta y la autoría las pone la base). */
export function filaDeRetencion(retencion: RetencionRecibida): typeof retencionesRecibidas.$inferInsert {
  return {
    id: retencion.id,
    empresaId: retencion.empresaId,
    documentoId: retencion.documentoId,
    clienteId: retencion.clienteId,
    regla: retencion.regla,
    impuesto: retencion.impuesto,
    origen: retencion.origen,
    referenciaDeSaldoInicial: retencion.referenciaDeSaldoInicial,
    fechaDeSaldoInicial: retencion.origen === 'saldo_inicial' ? retencion.fechaDelDocumento : null,
    base: deCentavos(retencion.base),
    porcentaje: retencion.porcentaje === null ? null : deCentavos(retencion.porcentaje),
    montoPropuesto: deCentavos(retencion.montoPropuesto),
    monto: deCentavos(retencion.monto),
    montoAntesDeNotas: deCentavos(retencion.montoAntesDeNotas),
    motivoDelAjuste: retencion.motivoDelAjuste,
    esIndebida: retencion.esIndebida,
    constanciaId: retencion.constanciaId,
    periodoDeAplicacion: retencion.periodoDeAplicacion,
    descontadaEn: retencion.descontadaEn,
    cobroId: retencion.cobroId,
  };
}

export function constanciaDeFila(fila: FilaDeConstancia): ConstanciaRecibida {
  return {
    id: fila.id,
    empresaId: fila.empresaId,
    clienteId: fila.clienteId,
    impuesto: fila.impuesto,
    numero: fila.numero,
    fecha: fila.fecha,
    total: aCentavos(fila.total),
    archivoId: fila.archivoId,
    esElDocumento: fila.esElDocumento,
    estado: fila.estado,
  };
}

export function filaDeConstancia(constancia: ConstanciaRecibida): typeof constanciasRecibidas.$inferInsert {
  return {
    id: constancia.id,
    empresaId: constancia.empresaId,
    clienteId: constancia.clienteId,
    impuesto: constancia.impuesto,
    numero: constancia.numero,
    fecha: constancia.fecha,
    total: deCentavos(constancia.total),
    archivoId: constancia.archivoId,
    esElDocumento: constancia.esElDocumento,
  };
}
