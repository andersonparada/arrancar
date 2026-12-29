import type { MarcaDeLineaDeFactura } from '../../dominio/marca-de-la-nota.js';
import { and, desc, eq, gt, or, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ClaveDeDocumento,
  ConsultasDeDocumentos,
  FacturaParaNota,
} from '../../aplicacion/puertos/puertos-de-documentos.js';
import type { DestinoDeDocumento } from '../../dominio/destinos-de-documento.js';
import type { DocumentoAnuladoConRetenciones } from '../../dominio/retencion-practicada.js';
import type { ReglaDeRetencion } from '../../dominio/retencion-propuesta.js';
import type { MotivoSinCredito } from '../../dominio/tipos-de-documento.js';
import { lineasDeDocumento } from './lineas-de-documento.tablas.js';
import { documentos } from './documentos.tablas.js';
import { recibosDeFactura } from './recibos-de-factura.tablas.js';
import { retenciones } from './retenciones.tablas.js';

/** La misma autorización FEL, o el mismo NIT del emisor, tipo, serie y número; sin ninguna de las dos claves, nada. */
function mismaIdentidad(clave: ClaveDeDocumento): SQL | undefined {
  const deLaFel = clave.autorizacionFel ? eq(documentos.autorizacionFel, clave.autorizacionFel) : undefined;
  const delSat =
    clave.nitEmisor && clave.serie
      ? and(
          eq(documentos.nitEmisor, clave.nitEmisor),
          eq(documentos.tipo, clave.tipo),
          eq(documentos.serie, clave.serie),
          eq(documentos.numero, clave.numero),
        )
      : undefined;
  return or(deLaFel, delSat);
}

interface FilaDeRetencionAnulada {
  documentoId: string;
  serie: string | null;
  numero: string;
  impuesto: 'iva' | 'isr';
  regla: string;
  monto: string;
}

/** Con las filas ordenadas del anulado más reciente al más antiguo, el primer documento con sus retenciones. */
function delMasReciente(filas: FilaDeRetencionAnulada[]): DocumentoAnuladoConRetenciones | null {
  const primero = filas[0];
  if (!primero) return null;
  return {
    serie: primero.serie,
    numero: primero.numero,
    retenciones: filas
      .filter((fila) => fila.documentoId === primero.documentoId)
      .map((fila) => ({
        impuesto: fila.impuesto,
        regla: fila.regla as ReglaDeRetencion,
        monto: aCentavos(fila.monto),
      })),
  };
}

const SIN_SUMAS = {
  totalDeCredito: '0',
  ivaDeCredito: '0',
  totalDeDebito: '0',
  ivaDeDebito: '0',
  enMonedaDeCredito: '0',
  enMonedaDeDebito: '0',
};

type ColumnaSumable = typeof documentos.total | typeof documentos.iva | typeof documentos.totalEnMoneda;

/** Las seis sumas de las notas vigentes de una factura: total, IVA y total en moneda, de crédito y de débito. */
function columnasDeLaSuma() {
  const deLaFamilia = (tipo: string, columna: ColumnaSumable) =>
    sql<string>`coalesce(sum(${columna}) filter (where ${documentos.tipo} = ${tipo}), 0)`;
  return {
    totalDeCredito: deLaFamilia('nota_de_credito', documentos.total),
    ivaDeCredito: deLaFamilia('nota_de_credito', documentos.iva),
    totalDeDebito: deLaFamilia('nota_de_debito', documentos.total),
    ivaDeDebito: deLaFamilia('nota_de_debito', documentos.iva),
    enMonedaDeCredito: deLaFamilia('nota_de_credito', documentos.totalEnMoneda),
    enMonedaDeDebito: deLaFamilia('nota_de_debito', documentos.totalEnMoneda),
  };
}

async function respaldaRecibos(facturaId: string): Promise<boolean> {
  const enlaces = await transaccionEnCurso()
    .select({ id: recibosDeFactura.id })
    .from(recibosDeFactura)
    .where(eq(recibosDeFactura.facturaId, facturaId))
    .limit(1);
  return enlaces.length > 0;
}

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class ConsultasDeDocumentosDrizzle implements ConsultasDeDocumentos {
  async marcasDeLaFactura(id: string): Promise<MarcaDeLineaDeFactura[]> {
    return transaccionEnCurso()
      .select({ conceptoId: lineasDeDocumento.conceptoId, esActivoFijo: lineasDeDocumento.esActivoFijo })
      .from(lineasDeDocumento)
      .where(eq(lineasDeDocumento.documentoId, id));
  }

  async buscarFacturaParaNota(id: string, bloquear: boolean): Promise<FacturaParaNota | null> {
    const consulta = transaccionEnCurso().select().from(documentos).where(eq(documentos.id, id));
    const [factura] = await (bloquear ? consulta.for('update') : consulta);
    if (!factura) return null;
    const notas = await this.sumaDeNotasVigentes(id);
    return {
      id: factura.id,
      tipo: factura.tipo,
      estado: factura.estado,
      proveedorId: factura.proveedorId,
      destino: factura.destino,
      motivoSinCredito: factura.motivoSinCredito as MotivoSinCredito | null,
      regimenIvaDeLaEmpresa: factura.regimenIvaDeLaEmpresa,
      fechaEmision: factura.fechaEmision,
      ...((await respaldaRecibos(id)) ? { respaldaUnRecibo: true } : {}),
      muestraEnReportesSat: factura.muestraEnReportesSat,
      moneda: factura.moneda,
      total: aCentavos(factura.total),
      iva: aCentavos(factura.iva),
      ...notas.enQuetzales,
      // Solo una factura de otra moneda se mide en ella; en quetzales rige el tope de total e IVA.
      ...(factura.moneda === 'GTQ' ? {} : { enMoneda: { total: aCentavos(factura.totalEnMoneda), ...notas.enMoneda } }),
    };
  }

  async ultimoDestinoDelProveedor(proveedorId: string): Promise<DestinoDeDocumento | null> {
    const [fila] = await transaccionEnCurso()
      .select({ destino: documentos.destino })
      .from(documentos)
      .where(eq(documentos.proveedorId, proveedorId))
      .orderBy(desc(documentos.creadoEn))
      .limit(1);
    return fila?.destino ?? null;
  }

  async buscarAnuladoConRetenciones(clave: ClaveDeDocumento): Promise<DocumentoAnuladoConRetenciones | null> {
    const identidad = mismaIdentidad(clave);
    if (!identidad) return null;
    const filas = await transaccionEnCurso()
      .select({
        documentoId: documentos.id,
        serie: documentos.serie,
        numero: documentos.numero,
        impuesto: retenciones.impuesto,
        regla: retenciones.regla,
        monto: retenciones.monto,
      })
      .from(documentos)
      .innerJoin(retenciones, eq(retenciones.documentoId, documentos.id))
      .where(and(eq(documentos.estado, 'anulado'), gt(retenciones.monto, '0'), identidad))
      .orderBy(desc(documentos.anuladoEn));
    return delMasReciente(filas);
  }

  /** Lo que ya corrigieron las notas vigentes de la factura, por familia de nota, en centavos. */
  private async sumaDeNotasVigentes(facturaId: string) {
    const [suma] = await transaccionEnCurso()
      .select(columnasDeLaSuma())
      .from(documentos)
      .where(and(eq(documentos.documentoAfectadoId, facturaId), eq(documentos.estado, 'vigente')));
    const fila = suma ?? SIN_SUMAS;
    return {
      enQuetzales: {
        totalDeNotasDeCredito: aCentavos(fila.totalDeCredito),
        ivaDeNotasDeCredito: aCentavos(fila.ivaDeCredito),
        totalDeNotasDeDebito: aCentavos(fila.totalDeDebito),
        ivaDeNotasDeDebito: aCentavos(fila.ivaDeDebito),
      },
      enMoneda: {
        totalDeNotasDeCredito: aCentavos(fila.enMonedaDeCredito),
        totalDeNotasDeDebito: aCentavos(fila.enMonedaDeDebito),
      },
    };
  }
}
