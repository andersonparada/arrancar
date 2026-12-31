import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { RecursoEnUso } from '../../../core/compartido/aplicacion/errores.js';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../../core/compartido/dominio/fecha-local.js';
import { interpretarErrorDePostgres } from '../../../core/compartido/infraestructura/errores-de-postgres.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { liquidacionADto } from '../../aplicacion/dto/liquidacion.dto.js';
import { notasDe, sumaDeNotasVigentes } from './notas-de-documento.drizzle.js';
import { retencionADto, type RetencionRecibidaDto } from '../../aplicacion/dto/retenciones.dto.js';
import type {
  ClaveDeDocumentoDeVenta,
  DatosDeAnulacionGuardada,
  DocumentoGuardadoDeVenta,
  FacturaConNotasGuardada,
  RepositorioDeDocumentosDeVenta,
  NumeracionSustituta,
} from '../../aplicacion/puertos/puertos-de-documentos.js';
import { DocumentoConVenta } from '../../dominio/errores-de-baja.js';
import type { DocumentoDeVenta } from '../../dominio/documento-de-venta.js';
import { conceptosDeIngreso } from './conceptos-de-ingreso.tablas.js';
import { mapeadorDeDocumentoDeVenta } from './documento-de-venta.mapeador.js';
import { anotarSustituta, sustitutaDe } from './sustitutas.drizzle.js';
import { documentos } from './documentos.tablas.js';
import { fichaDe, type FilaDeDocumento } from './ficha-de-documento-de-venta.mapeador.js';
import { lineasDeDocumento } from './lineas-de-documento.tablas.js';
import { liquidacionesDe } from './repositorio-de-liquidaciones.drizzle.js';
import { COLUMNAS_DE_RETENCION, retencionDeFila } from './retencion-recibida.mapeador.js';
import { retencionesRecibidas } from './retenciones-recibidas.tablas.js';

const cambioDeAutoria = () => ({ actualizadoEn: new Date(), actualizadoPor: deLaTransaccion.usuario() });

/** Mismo tipo, serie y número, o la misma autorización FEL. */
function conElMismoNumeroOAutorizacion(clave: ClaveDeDocumentoDeVenta) {
  const mismoNumero = and(
    sql`coalesce(${documentos.tipoDte}, ${documentos.tipo}) = ${clave.tipoOTipoDte}`,
    sql`coalesce(${documentos.serie}, '') = ${clave.serie ?? ''}`,
    eq(documentos.numero, clave.numero),
  );
  const misma = clave.autorizacionFel
    ? sql`(${documentos.autorizacionFel} = ${clave.autorizacionFel} or ${documentos.sustitutaAutorizacionFel} = ${clave.autorizacionFel})`
    : sql`false`;
  return sql`((${mismoNumero}) or ${misma})`;
}

/** Las retenciones del documento (vigentes y anuladas), en el orden en que nacieron; las de IVA antes que las de ISR. */
async function retencionesDe(documentoId: string): Promise<RetencionRecibidaDto[]> {
  const filas = await transaccionEnCurso()
    .select(COLUMNAS_DE_RETENCION)
    .from(retencionesRecibidas)
    .where(eq(retencionesRecibidas.documentoId, documentoId))
    .orderBy(
      asc(retencionesRecibidas.creadoEn),
      desc(retencionesRecibidas.impuesto),
      asc(retencionesRecibidas.regla),
      asc(retencionesRecibidas.id),
    );
  return filas.map((fila) => retencionADto(retencionDeFila(fila)));
}

async function lineasDe(documentoId: string) {
  return transaccionEnCurso()
    .select({
      id: lineasDeDocumento.id,
      orden: lineasDeDocumento.orden,
      conceptoDeIngresoId: lineasDeDocumento.conceptoDeIngresoId,
      conceptoDeIngresoNombre: conceptosDeIngreso.nombre,
      tipo: lineasDeDocumento.tipo,
      claseFiscal: lineasDeDocumento.claseFiscal,
      descripcion: lineasDeDocumento.descripcion,
      total: lineasDeDocumento.total,
      base: lineasDeDocumento.base,
      iva: lineasDeDocumento.iva,
      otrosImpuestos: lineasDeDocumento.otrosImpuestos,
    })
    .from(lineasDeDocumento)
    .innerJoin(conceptosDeIngreso, eq(conceptosDeIngreso.id, lineasDeDocumento.conceptoDeIngresoId))
    .where(eq(lineasDeDocumento.documentoId, documentoId))
    .orderBy(asc(lineasDeDocumento.orden));
}

async function filaDe(documentoId: string, bloquear: boolean): Promise<FilaDeDocumento | undefined> {
  const consulta = transaccionEnCurso().select().from(documentos).where(eq(documentos.id, documentoId));
  const [fila] = bloquear ? await consulta.for('update') : await consulta;
  return fila;
}

/** Documentos de venta en PostgreSQL; la seguridad por empresa (RLS) limita todo a la empresa de la transacción. */
export class RepositorioDeDocumentosDeVentaDrizzle implements RepositorioDeDocumentosDeVenta {
  async agregar(documento: DocumentoDeVenta): Promise<void> {
    const filas = mapeadorDeDocumentoDeVenta.aFilas(documento);
    const transaccion = transaccionEnCurso();
    await transaccion.insert(documentos).values(filas.documento);
    await transaccion.insert(lineasDeDocumento).values(filas.lineas);
  }

  /**
   * Ocupan su número lo vigente y lo anulado en la SAT (ese número no se reutiliza); lo anulado por error de captura o
   * por no ser de la empresa no estorba al documento correcto. Es la misma condición de los índices únicos.
   */
  async buscarRepetido(clave: ClaveDeDocumentoDeVenta): Promise<{ id: string } | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: documentos.id })
      .from(documentos)
      .where(
        and(
          conElMismoNumeroOAutorizacion(clave),
          sql`(${documentos.causaDeAnulacion} is null or ${documentos.causaDeAnulacion} in ('fel_anulada_en_la_sat', 'rechazada_por_la_sat'))`,
        ),
      )
      .limit(1);
    return fila ?? null;
  }

  async fechaDeUnRegistroAnuladoPorError(clave: ClaveDeDocumentoDeVenta): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ anuladoEn: documentos.anuladoEn })
      .from(documentos)
      .where(
        and(
          conElMismoNumeroOAutorizacion(clave),
          sql`${documentos.causaDeAnulacion} in ('error_de_captura', 'no_corresponde_a_la_empresa')`,
        ),
      )
      .orderBy(desc(documentos.anuladoEn))
      .limit(1);
    return fila?.anuladoEn ? fechaLocalEn(fila.anuladoEn, ZONA_HORARIA_POR_OMISION) : null;
  }

  async buscar(documentoId: string, bloquear: boolean): Promise<DocumentoGuardadoDeVenta | null> {
    const fila = await filaDe(documentoId, bloquear);
    if (!fila) return null;
    const lineas = await lineasDe(documentoId);
    const notas = await notasDe(documentoId);
    const retenciones = await retencionesDe(documentoId);
    const liquidaciones = await liquidacionesDe(documentoId);
    const hechos = {
      anulado: fila.estado === 'anulado',
      procesadoEnElDestino: fila.procesadoEnDestinoEn !== null,
      deUnaVenta: fila.moduloDeOrigen !== null,
      notasVigentes: notas.filter((nota) => nota.estado === 'vigente').length,
      notasEnTotal: notas.length,
    };
    return {
      ficha: fichaDe(fila, { lineas, notas, retenciones, liquidaciones: liquidaciones.map(liquidacionADto), hechos }),
      hechos,
      clienteId: fila.clienteId,
    };
  }

  async facturaConNotas(facturaId: string, bloquear: boolean): Promise<FacturaConNotasGuardada | null> {
    const fila = await filaDe(facturaId, bloquear);
    if (!fila) return null;
    const credito = await sumaDeNotasVigentes(facturaId, 'nota_de_credito');
    const debito = await sumaDeNotasVigentes(facturaId, 'nota_de_debito');
    return {
      id: fila.id,
      tipo: fila.tipo,
      estado: fila.estado,
      clienteId: fila.clienteId,
      fechaEmision: fila.fechaEmision,
      destino: fila.destino,
      total: aCentavos(fila.total),
      iva: aCentavos(fila.iva),
      totalDeNotasDeCredito: credito.total,
      ivaDeNotasDeCredito: credito.iva,
      cantidadDeNotasDeCredito: credito.cantidad,
      totalDeNotasDeDebito: debito.total,
      ivaDeNotasDeDebito: debito.iva,
    };
  }

  async anular(documentoId: string, datos: DatosDeAnulacionGuardada): Promise<void> {
    await transaccionEnCurso()
      .update(documentos)
      .set({
        estado: 'anulado',
        anuladoEn: new Date(),
        anuladoPor: datos.anuladoPor,
        motivoDeAnulacion: datos.motivo,
        causaDeAnulacion: datos.causa,
        fechaDeAnulacion: datos.fecha,
        anulacionPendienteEnDestinoEn: datos.pendienteEnElDestino ? new Date() : null,
        ...cambioDeAutoria(),
      })
      .where(eq(documentos.id, documentoId));
  }

  async sustituirNumeracion(documentoId: string, datos: NumeracionSustituta): Promise<void> {
    await transaccionEnCurso()
      .update(documentos)
      .set({ ...datos, dteEmitidoId: null, ...cambioDeAutoria() })
      .where(eq(documentos.id, documentoId));
  }

  sustitutaDe(documentoId: string) {
    return sustitutaDe(documentoId);
  }

  anotarSustituta(documentoId: string, datos: NumeracionSustituta): Promise<void> {
    return anotarSustituta(documentoId, datos);
  }

  async resolverPendienteEnDestino(documentoId: string): Promise<void> {
    await transaccionEnCurso()
      .update(documentos)
      .set({ anulacionPendienteEnDestinoEn: null, ...cambioDeAutoria() })
      .where(eq(documentos.id, documentoId));
  }

  async eliminar(documentoId: string): Promise<void> {
    try {
      await transaccionEnCurso().delete(documentos).where(eq(documentos.id, documentoId));
    } catch (error) {
      if (interpretarErrorDePostgres(error) instanceof RecursoEnUso) throw new DocumentoConVenta();
      throw error;
    }
  }

  async marcarProcesado(documentoId: string, procesado: boolean): Promise<void> {
    const cambios = { procesadoEnDestinoEn: procesado ? new Date() : null, ...cambioDeAutoria() };
    await transaccionEnCurso().update(documentos).set(cambios).where(eq(documentos.id, documentoId));
  }
}
