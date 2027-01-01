import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CifrasDeLinea } from '../../aplicacion/puertos/facturas.js';
import { aDiezmilesimas } from '../../dominio/cantidades.js';
import { aCentavos } from '../../dominio/liga-con-factura.js';

type Fila = Record<
  | 'orden_id'
  | 'linea_id'
  | 'moneda'
  | 'tipo_oficial'
  | 'pedida'
  | 'recibida'
  | 'facturada'
  | 'total'
  | 'devuelta_con_reposicion'
  | 'devuelta_sin_reposicion'
  | 'total_de_notas',
  string
> & { pactado: string | null; otra_moneda: boolean; por_repartir: boolean; documentos: string[] };

const cifrasDe = (f: Fila): CifrasDeLinea => ({
  ordenId: f.orden_id,
  lineaId: f.linea_id,
  moneda: f.moneda.trim(),
  tipoOficial: f.tipo_oficial,
  pedida: aDiezmilesimas(f.pedida),
  pactado: f.pactado === null ? null : aCentavos(f.pactado),
  recibida: aDiezmilesimas(f.recibida),
  facturado: {
    cantidad: aDiezmilesimas(f.facturada),
    total: aCentavos(f.total),
    devueltaConReposicion: aDiezmilesimas(f.devuelta_con_reposicion),
    devueltaSinReposicion: aDiezmilesimas(f.devuelta_sin_reposicion),
    totalDeNotas: aCentavos(f.total_de_notas),
  },
  otraMoneda: f.otra_moneda,
  porRepartir: f.por_repartir,
  documentos: f.documentos,
});

/** La base mira toda la empresa y entrega solo cantidades y montos por línea; va en su propia consulta. */
export async function cifrasParaCotejar(documentoIds: readonly string[]): Promise<CifrasDeLinea[]> {
  if (documentoIds.length === 0) return [];
  const { rows } = await transaccionEnCurso().execute<Fila>(
    sql`select orden_id, linea_id, moneda, tipo_oficial::text, pedida::text, pactado::text, recibida::text,
      facturada::text, total::text, devuelta_con_reposicion::text, devuelta_sin_reposicion::text,
      total_de_notas::text, otra_moneda, por_repartir, documentos
      from compras.cifras_para_cotejar(${`{${documentoIds.join(',')}}`}::uuid[])`,
  );
  return rows.map(cifrasDe);
}
