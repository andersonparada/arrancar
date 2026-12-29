import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { ZONA_HORARIA_POR_OMISION } from '../../../core/compartido/dominio/fecha-local.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { facturasAnteriores } from '../../../libro-de-compras/infraestructura/persistencia/facturas-anteriores.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { LecturaDeCompras, RangoDelReporte } from '../../aplicacion/puertos/lecturas-del-reporte.js';
import type { MovimientoDeCompra } from '../../dominio/contra-real/entrada.js';
import { medidasDe, sinMarcas, type MarcasDeLinea } from '../../dominio/contra-real/medidas-de-linea.js';
import { costoDeLaLinea, signoDelDocumento } from './costo-de-compra.sql.js';

type LineaDeCompra = Omit<MovimientoDeCompra, 'medida'> & { medidas: ReturnType<typeof medidasDe> };

type Fila = MarcasDeLinea & { conceptoId: string; concepto: string; mes: string; anterior: boolean; monto: string };

const anuladoPorElEmisor = sql`(${documentos.estado} = 'anulado' and ${documentos.causaDeAnulacion} = 'fel_anulada_por_el_emisor')`;
const diaDeLaAnulacion = sql`(${documentos.anuladoEn} at time zone ${sql.raw(`'${ZONA_HORARIA_POR_OMISION}'`)})::date`;

/**
 * Cada documento cuenta el día de su emisión. Uno anulado por error «nunca existió»; el que anuló su emisor queda en
 * su mes y resta en el de la anulación.
 */
const movimientosDeDocumentos = sql`
  select ${documentos.id} as documento, ${documentos.fechaEmision} as fecha, 1 as sentido from ${documentos}
    where ${documentos.estado} = 'vigente' or ${anuladoPorElEmisor}
  union all
  select ${documentos.id}, ${diaDeLaAnulacion}, -1 from ${documentos} where ${anuladoPorElEmisor}`;

/** Si es una nota que corrige una factura de antes del presupuesto. */
const corrigeAlgoAnterior = (desde: string): SQL => sql`(${documentos.tipo} = 'nota_de_credito' and coalesce(
  (select afectado.fecha_emision from ${documentos} afectado where afectado.id = ${documentos.documentoAfectadoId}),
  (select ${facturasAnteriores.fechaEmision} from ${facturasAnteriores}
    where ${facturasAnteriores.id} = ${documentos.facturaAnteriorId})) < ${desde}::date)`;

export class RealDeComprasDrizzle implements LecturaDeCompras {
  async movimientos(rango: RangoDelReporte): Promise<MovimientoDeCompra[]> {
    const lineas = await this.lineas(rango);
    return lineas.flatMap(({ medidas, ...linea }) => medidas.map((medida) => ({ ...linea, medida })));
  }

  /** Como `movimientos`, pero cada compra una sola vez, con todo lo que puede medir. */
  private async lineas({ desde, antesDe }: RangoDelReporte): Promise<LineaDeCompra[]> {
    const { rows } = await transaccionEnCurso().execute<Fila>(sql`
      select ${lineasDeDocumento.conceptoId} as "conceptoId", ${conceptosDeGasto.nombre} as concepto,
        to_char(m.fecha, 'YYYY-MM-01') as mes, ${lineasDeDocumento.esActivoFijo} as "esActivoFijo",
        ${lineasDeDocumento.esInventario} as "esInventario", ${lineasDeDocumento.enPuenteDeInventario} as "enPuente",
        coalesce(${documentos.claseDeCargo} = 'intereses', false) as intereses,
        ${corrigeAlgoAnterior(desde)} as anterior,
        sum(m.sentido * ${signoDelDocumento} * ${costoDeLaLinea}) as monto
      from (${movimientosDeDocumentos}) m
      join ${documentos} on ${documentos.id} = m.documento
      join ${lineasDeDocumento} on ${lineasDeDocumento.documentoId} = ${documentos.id}
      join ${conceptosDeGasto} on ${conceptosDeGasto.id} = ${lineasDeDocumento.conceptoId}
      where m.fecha >= ${desde}::date and m.fecha < ${antesDe}::date
      group by 1, 2, 3, 4, 5, 6, 7, 8`);
    return rows.map(({ monto, mes, conceptoId, concepto, anterior, ...marcas }) => ({
      conceptoId,
      concepto,
      mes,
      anterior,
      centavos: aCentavos(monto),
      sinMarcas: sinMarcas(marcas),
      medidas: medidasDe(marcas),
    }));
  }
}
