import { desc, eq, sql } from 'drizzle-orm';
import { momentoDeRegistro } from '../../../core/base-datos/momento-de-registro.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PagoPendiente } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { enterosDeRetenciones } from '../../../libro-de-compras/infraestructura/persistencia/enteros-de-retenciones.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import {
  declaracionesDePeriodos,
  periodos,
} from '../../../libro-de-compras/infraestructura/persistencia/periodos.tablas.js';
import { retenciones } from '../../../libro-de-compras/infraestructura/persistencia/retenciones.tablas.js';
import type { ComprasParaDinero } from '../../aplicacion/puertos/lecturas-del-dinero.js';
import { desplazarMes } from '../../dominio/meses.js';
import type { EnlacesContables } from '../../dominio/dinero/entrada.js';
import type { HechoQueConsume } from '../../dominio/dinero/previsto.js';
import { medidasDe, sinMarcas, type MarcasDeLinea } from '../../dominio/contra-real/medidas-de-linea.js';
import { costoDeLaLinea, signoDelDocumento } from './costo-de-compra.sql.js';

type FilaDeCompra = MarcasDeLinea & {
  documentoId: string;
  corrigeId: string | null;
  registradoEn: string;
  conceptoId: string;
  mes: string;
  monto: string;
};

const aHecho = ({ monto, documentoId, corrigeId, registradoEn, conceptoId, mes, ...marcas }: FilaDeCompra) => {
  const medidas = medidasDe(marcas);
  const id = `${documentoId}:${conceptoId}:${medidas.join()}`;
  const centavos = aCentavos(monto);
  return { id, documentoId, corrigeId, registradoEn, conceptoId, mes, medidas, centavos, sinMarcas: sinMarcas(marcas) };
};

export class ComprasParaDineroDrizzle implements ComprasParaDinero {
  /** Documento por documento y solo lo vigente: un anulado no consume. */
  async hechos(desde: string, enlaces: EnlacesContables | null): Promise<HechoQueConsume[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeCompra>(sql`
      select ${documentos.id} as "documentoId", ${documentos.documentoAfectadoId} as "corrigeId",
        ${momentoDeRegistro(documentos.creadoEn)} as "registradoEn", ${lineasDeDocumento.conceptoId} as "conceptoId",
        to_char(${documentos.fechaEmision}, 'YYYY-MM-01') as mes, ${lineasDeDocumento.esActivoFijo} as "esActivoFijo",
        ${lineasDeDocumento.esInventario} as "esInventario", ${lineasDeDocumento.enPuenteDeInventario} as "enPuente",
        coalesce(${documentos.claseDeCargo} = 'intereses', false) as intereses,
        sum(${signoDelDocumento} * ${costoDeLaLinea}) as monto
      from ${lineasDeDocumento} join ${documentos} on ${documentos.id} = ${lineasDeDocumento.documentoId}
      where ${documentos.estado} = 'vigente' and ${documentos.fechaEmision} >= ${desde}::date
      group by 1, 2, 3, 4, 5, 6, 7, 8, 9`);
    const cuentas = enlaces?.cuentaDeConceptoDeGasto;
    return rows.map(aHecho).map((hecho) => ({
      ...hecho,
      cuentaId: cuentas?.get(hecho.conceptoId) ?? cuentas?.get(null) ?? null,
    }));
  }

  async creditoPorMes(desde: string): Promise<Map<string, number>> {
    const { rows } = await transaccionEnCurso().execute<{ mes: string; monto: string }>(sql`
      select to_char(${documentos.fechaEmision}, 'YYYY-MM-01') as mes,
        sum(${signoDelDocumento} * (${lineasDeDocumento.iva} - ${lineasDeDocumento.ivaNoAcreditable})) as monto
      from ${lineasDeDocumento}
      join ${documentos} on ${documentos.id} = ${lineasDeDocumento.documentoId}
      where ${documentos.estado} = 'vigente' and ${documentos.fechaEmision} >= ${desde}::date
      group by 1`);
    return new Map(rows.map(({ mes, monto }) => [mes, aCentavos(monto)]));
  }

  /** Lo retenido a proveedores de cada mes que no se ha enterado; se paga el mes siguiente. */
  async retencionesPorEnterar(): Promise<PagoPendiente[]> {
    const { rows } = await transaccionEnCurso().execute<{ mes: string; impuesto: string; monto: string }>(sql`
      with retenido as (
        select date_trunc('month', ${retenciones.fecha})::date as mes, ${retenciones.impuesto} as impuesto,
          sum(${retenciones.monto}) as monto
        from ${retenciones} join ${documentos} on ${documentos.id} = ${retenciones.documentoId}
        where ${documentos.estado} = 'vigente' group by 1, 2),
      enterado as (
        select ${enterosDeRetenciones.mes} as mes, split_part(${enterosDeRetenciones.grupo}, '_', 1) as impuesto,
          sum(${enterosDeRetenciones.impuesto}) as monto
        from ${enterosDeRetenciones} where ${enterosDeRetenciones.estado} = 'vigente' group by 1, 2)
      select r.mes::text as mes, r.impuesto, (r.monto - coalesce(e.monto, 0))::text as monto
      from retenido r left join enterado e using (mes, impuesto)
      where r.monto > coalesce(e.monto, 0)`);
    return rows.map(({ mes, impuesto, monto }) => ({
      sentido: 'sale',
      concepto: `Retenciones de ${impuesto.toUpperCase()}`,
      fecha: desplazarMes(mes, 1).replace(/-01$/, '-10'),
      centavos: aCentavos(monto),
    }));
  }

  async declarado() {
    const bd = transaccionEnCurso();
    const [ultimo] = await bd
      .select({ periodo: periodos.periodo })
      .from(periodos)
      .where(eq(periodos.estado, 'declarado'))
      .orderBy(desc(periodos.periodo))
      .limit(1);
    if (!ultimo) return { remanenteCentavos: 0, primerMesSinDeclarar: null };
    const [declaracion] = await bd
      .select({
        sobrante: sql<string>`coalesce((${declaracionesDePeriodos.foto} #>> '{remanentes,creditoAlSiguiente}')::numeric, 0)
          + coalesce((${declaracionesDePeriodos.foto} #>> '{remanentes,remanenteAlSiguiente}')::numeric, 0)`,
      })
      .from(declaracionesDePeriodos)
      .where(
        sql`${declaracionesDePeriodos.periodo} = ${ultimo.periodo} and ${declaracionesDePeriodos.foto} is not null`,
      )
      .orderBy(desc(declaracionesDePeriodos.secuencia))
      .limit(1);
    return {
      remanenteCentavos: aCentavos(Number(declaracion?.sobrante ?? 0).toFixed(2)),
      primerMesSinDeclarar: desplazarMes(ultimo.periodo, 1),
    };
  }
}
