import { sql, type AnyColumn, type SQL } from 'drizzle-orm';

/** Lo que decide hasta cuándo una compra anulada sigue en una puente (CT-ORI-h). */
export interface CorteConAnuladas {
  /** El día que se mide, `AAAA-MM-DD`. */
  alCorte: string;
  /** La fecha de inicio de la empresa: ningún documento tiene efecto antes de ella. */
  fechaDeInicio: string | null;
  /** `null` o ausente sin Contabilidad activa o sin inicio: ninguna compra quedó en una apertura. */
  inicioContable?: { fecha: string; aperturaArmadaEn: Date | null } | null;
  /** Las que la contabilidad reversó después del corte: hasta entonces estaban en el mayor. */
  comprasReversadasDespues?: readonly string[];
}

/** Las columnas de `libro_de_compras.documentos` que hacen falta (la tabla la pone quien consulta). */
export interface ColumnasDeCompra {
  id: AnyColumn | SQL;
  estado: AnyColumn | SQL;
  fechaEmision: AnyColumn | SQL;
  creadoEn: AnyColumn | SQL;
  anuladoEn: AnyColumn | SQL;
}

/**
 * La recogió la apertura (efecto anterior al inicio contable y registrada antes de armar; sin armar todavía, todo cuenta
 * como anterior) y se anuló un día posterior al corte.
 */
function recogidaYAunNoAnulada(compra: ColumnasDeCompra, corte: CorteConAnuladas): SQL {
  const { inicioContable, alCorte, fechaDeInicio } = corte;
  if (!inicioContable) return sql`false`;
  const armada = inicioContable.aperturaArmadaEn;
  const antesDeArmar = armada ? sql`${compra.creadoEn} < ${armada.toISOString()}::timestamptz` : sql`true`;
  return sql`(greatest(${compra.fechaEmision}, ${fechaDeInicio}::date) < ${inicioContable.fecha}::date
    and ${antesDeArmar} and (${compra.anuladoEn} at time zone 'America/Guatemala')::date > ${alCorte}::date)`;
}

/**
 * Qué compras cuentan en una puente al corte: las vigentes y, hasta que dejan de estar en el mayor, las anuladas que
 * recogió la apertura o cuya partida se reversó después. Una cuya partida se anuló no vuelve a contar.
 */
export function compraQueCuentaEnLaPuente(compra: ColumnasDeCompra, corte: CorteConAnuladas): SQL {
  const reversadas = corte.comprasReversadasDespues ?? [];
  const reversada =
    reversadas.length === 0
      ? sql`false`
      : sql`${compra.id} in (${sql.join(
          reversadas.map((id) => sql`${id}::uuid`),
          sql`, `,
        )})`;
  return sql`(${compra.estado} = 'vigente' or ${recogidaYAunNoAnulada(compra, corte)} or ${reversada})`;
}
