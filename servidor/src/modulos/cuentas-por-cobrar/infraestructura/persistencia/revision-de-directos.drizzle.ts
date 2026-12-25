import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDeLaRevisionDeDirectos,
  FaltantesDeUnaPersona,
  SalidaAlDepositar,
} from '../../aplicacion/puertos/puertos-de-la-revision-de-directos.js';
import { nombreDe } from './directos-del-rango.consulta.js';
import { registradoDespuesDelCorte } from './registrado-despues-del-corte.consulta.js';
import { ventasAnuladas } from './ventas-anuladas-sin-caja.consulta.js';

/** El depósito cuenta en su fecha y su reversa en la suya, como en el saldo. */
const hechosDeDepositos = sql`with hechos as (
  select creado_por, total_de_recibos, monto_depositado, diferencia, fecha, 1 as signo
    from cuentas_por_cobrar.depositos_de_efectivo
  union all
  select creado_por, total_de_recibos, monto_depositado, diferencia, fecha_de_reversa, -1
    from cuentas_por_cobrar.depositos_de_efectivo where fecha_de_reversa is not null
)`;

async function faltantesPorPersona(corte: string): Promise<FaltantesDeUnaPersona[]> {
  const { rows } = await transaccionEnCurso().execute<Record<string, string>>(sql`${hechosDeDepositos}
    select ${nombreDe(sql`hechos.creado_por`)} as persona, sum(signo) as cantidad,
      (-sum(signo * diferencia))::text as total
    from hechos where diferencia < 0 and fecha <= ${corte}::date
    group by hechos.creado_por having sum(signo) > 0 order by 1`);
  return rows.map(({ persona, cantidad, total }) => ({
    persona: persona ?? null,
    cantidad: Number(cantidad),
    centavos: aCentavos(total!),
  }));
}

async function salidaAlDepositar({ desde, hasta }: { desde: string; hasta: string }): Promise<SalidaAlDepositar> {
  const { rows } = await transaccionEnCurso().execute<Record<string, string>>(sql`${hechosDeDepositos}
    select coalesce(sum(signo * total_de_recibos), 0)::text as salio,
      coalesce(sum(signo * monto_depositado), 0)::text as depositado,
      coalesce(-sum(signo * diferencia) filter (where diferencia < 0), 0)::text as faltante,
      coalesce(sum(signo * diferencia) filter (where diferencia > 0), 0)::text as sobrante
    from hechos where fecha between ${desde}::date and ${hasta}::date`);
  const fila = rows[0]!;
  return {
    salioCentavos: aCentavos(fila['salio']!),
    depositadoCentavos: aCentavos(fila['depositado']!),
    faltanteCentavos: aCentavos(fila['faltante']!),
    sobranteCentavos: aCentavos(fila['sobrante']!),
  };
}

export class RevisionDeDirectosDrizzle implements ConsultasDeLaRevisionDeDirectos {
  readonly ventasAnuladas = ventasAnuladas;
  readonly registradoDespuesDelCorte = registradoDespuesDelCorte;
  readonly faltantesPorPersona = faltantesPorPersona;
  readonly salidaAlDepositar = salidaAlDepositar;
}
