import { desc, eq, sql } from 'drizzle-orm';
import { enlaces } from '../../../contabilidad/infraestructura/persistencia/enlaces.tablas.js';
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
import type { HechoQueConsume } from '../../dominio/dinero/previsto.js';
import { signoDelDocumento } from './costo-de-compra.sql.js';
import { RealDeComprasDrizzle } from './real-de-compras.drizzle.js';

const SIN_FIN = '9999-01-01';

/** La cuenta de cada concepto según los enlaces de Contabilidad; la de «todos los conceptos» si no tiene la suya. */
async function cuentasPorConcepto(): Promise<(conceptoId: string) => string | null> {
  const filas = await transaccionEnCurso().select().from(enlaces).where(eq(enlaces.rol, 'gasto_por_concepto'));
  const porLlave = new Map(filas.map((fila) => [fila.llave, fila.cuentaId]));
  return (conceptoId) => porLlave.get(conceptoId) ?? porLlave.get(null) ?? null;
}

export class ComprasParaDineroDrizzle implements ComprasParaDinero {
  async hechos(desde: string, conContabilidad: boolean): Promise<HechoQueConsume[]> {
    const lineas = await new RealDeComprasDrizzle().lineas({ desde, antesDe: SIN_FIN });
    const cuentaDe = conContabilidad ? await cuentasPorConcepto() : () => null;
    return lineas.map(({ conceptoId, mes, centavos, medidas }) => ({
      conceptoId,
      cuentaId: cuentaDe(conceptoId),
      mes,
      centavos,
      medidas,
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
