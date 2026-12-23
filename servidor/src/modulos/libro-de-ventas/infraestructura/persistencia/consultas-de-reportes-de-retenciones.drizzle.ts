import { and, asc, eq, gte, isNotNull, isNull, lte, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { ConsultasDeReportesDeRetenciones } from '../../aplicacion/puertos/puertos-de-reportes.js';
import type {
  EstadoDeRetencionDelReporte,
  RetencionDelReporte,
  RetencionSinConstancia,
} from '../../dominio/reportes/filas-de-reportes.js';
import type { RangoDePeriodos } from '../../dominio/reportes/rango-de-periodos.js';
import { constanciasRecibidas } from './constancias-recibidas.tablas.js';
import { documentos } from './documentos.tablas.js';
import { retencionesRecibidas as retenciones } from './retenciones-recibidas.tablas.js';

const estadoDe = (constancia: string | null, descontadaEn: string | null): EstadoDeRetencionDelReporte => {
  if (constancia !== null) return 'con_constancia';
  return descontadaEn === null ? 'esperada' : 'descontada_sin_constancia';
};

const columnasDeLaRetencion = {
  periodoDeAplicacion: retenciones.periodoDeAplicacion,
  clienteId: retenciones.clienteId,
  cliente: terceros.nombreMostrar,
  nitDelCliente: terceros.nit,
  regla: retenciones.regla,
  impuesto: retenciones.impuesto,
  origen: retenciones.origen,
  serie: documentos.serie,
  numero: documentos.numero,
  referenciaDeSaldoInicial: retenciones.referenciaDeSaldoInicial,
  fechaDelDocumento: sql<string | null>`coalesce(${retenciones.fechaDeSaldoInicial}, ${documentos.fechaEmision})::text`,
  constancia: constanciasRecibidas.numero,
  fechaDeLaConstancia: constanciasRecibidas.fecha,
  descontadaEn: retenciones.descontadaEn,
  base: retenciones.base,
  monto: retenciones.monto,
};

type FilaDeRetencion = Record<'serie' | 'numero' | 'constancia' | 'descontadaEn', string | null> &
  Record<'referenciaDeSaldoInicial' | 'fechaDelDocumento' | 'fechaDeLaConstancia', string | null> &
  Pick<
    RetencionDelReporte,
    'periodoDeAplicacion' | 'clienteId' | 'cliente' | 'nitDelCliente' | 'regla' | 'impuesto' | 'origen'
  > &
  Record<'base' | 'monto', string>;

function retencionDeFila(crudo: FilaDeRetencion): RetencionDelReporte {
  const { serie, numero, descontadaEn, referenciaDeSaldoInicial, ...fila } = crudo;
  const delLibro = numero === null ? null : serie ? `${serie}-${numero}` : numero;
  const documento = delLibro ?? referenciaDeSaldoInicial;
  return {
    ...fila,
    documento,
    estado: estadoDe(fila.constancia, descontadaEn),
    base: aCentavos(fila.base),
    monto: aCentavos(fila.monto),
  };
}

const vigentesDelRango = (rango: RangoDePeriodos) =>
  and(
    eq(retenciones.estado, 'vigente'),
    gte(retenciones.periodoDeAplicacion, rango.desde),
    lte(retenciones.periodoDeAplicacion, rango.hasta),
  );

/** Lecturas de los reportes de retenciones; RLS limita todo a la empresa (y a la cuenta, para el cliente). */
export class ConsultasDeReportesDeRetencionesDrizzle implements ConsultasDeReportesDeRetenciones {
  async retencionesAplicadas(rango: RangoDePeriodos): Promise<RetencionDelReporte[]> {
    const filas = await transaccionEnCurso()
      .select(columnasDeLaRetencion)
      .from(retenciones)
      .innerJoin(clientes, eq(clientes.id, retenciones.clienteId))
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .leftJoin(
        documentos,
        and(eq(documentos.id, retenciones.documentoId), eq(documentos.empresaId, retenciones.empresaId)),
      )
      .leftJoin(
        constanciasRecibidas,
        and(
          eq(constanciasRecibidas.id, retenciones.constanciaId),
          eq(constanciasRecibidas.empresaId, retenciones.empresaId),
        ),
      )
      .where(vigentesDelRango(rango))
      .orderBy(asc(terceros.nombreMostrar), asc(retenciones.periodoDeAplicacion), asc(retenciones.creadoEn));
    return filas.map(retencionDeFila);
  }

  async descontadasSinConstancia(corte: string): Promise<RetencionSinConstancia[]> {
    const filas = await transaccionEnCurso()
      .select({
        clienteId: retenciones.clienteId,
        cliente: terceros.nombreMostrar,
        nitDelCliente: terceros.nit,
        descontadaEn: retenciones.descontadaEn,
        monto: retenciones.monto,
      })
      .from(retenciones)
      .innerJoin(clientes, eq(clientes.id, retenciones.clienteId))
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(
        and(
          eq(retenciones.estado, 'vigente'),
          isNull(retenciones.constanciaId),
          isNotNull(retenciones.descontadaEn),
          lte(retenciones.descontadaEn, corte),
        ),
      )
      .orderBy(asc(retenciones.descontadaEn));
    return filas.map((fila) => ({ ...fila, descontadaEn: fila.descontadaEn!, monto: aCentavos(fila.monto) }));
  }
}
