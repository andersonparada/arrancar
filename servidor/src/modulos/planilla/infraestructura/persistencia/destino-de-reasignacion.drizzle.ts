/** Lo que de la orden que recibe una reasignación topa cuánto se le puede pasar. */
import { eq, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { saldoDelDescuento } from '../../dominio/abonos/saldo-del-descuento.js';
import type { DestinoDeReasignacion, PedidoDeDestino } from '../../aplicacion/puertos/puertos-de-liberaciones.js';
import { sumasDeAbonosPorDescuento } from './abonos-de-descuentos.drizzle.js';
import { descontadoDe } from './descuento-de-calculo.mapeador.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';

const SIN_PLANILLA = '00000000-0000-0000-0000-000000000000';

type Fila = typeof descuentosProgramados.$inferSelect;

const centavosO = (texto: string | null): number | null => (texto === null ? null : aCentavos(texto));

async function saldoDe(fila: Fila, tomadoCentavos: number): Promise<number | null> {
  const abonos = (await sumasDeAbonosPorDescuento([fila.id])).get(fila.id);
  return saldoDelDescuento({
    montoTotalCentavos: centavosO(fila.montoTotal),
    tomadoCentavos,
    abonadoCentavos: abonos?.abonado ?? 0,
    reintegradoCentavos: abonos?.reintegrado ?? 0,
  });
}

/** Lo que le falta de su mes, si ordena un monto al mes. */
function faltaDelMes({ forma, cuota }: Fila, delMes: number): number | null {
  return forma === 'monto_mensual' && cuota !== null ? aCentavos(cuota) - delMes : null;
}

/** El menor entre lo que le falta de su saldo y de su mes; `null` sin ninguno de los dos. */
async function topeDe(fila: Fila, reciboHasta: string): Promise<number | null> {
  const planilla = { planillaId: SIN_PLANILLA, hasta: reciboHasta } as Parameters<typeof descontadoDe>[0];
  const descontado = (await descontadoDe(planilla, [fila.trabajadorId])).get(fila.id);
  const topes = [await saldoDe(fila, descontado?.tomado ?? 0), faltaDelMes(fila, descontado?.delMes ?? 0)];
  const ciertos = topes.filter((tope) => tope !== null);
  return ciertos.length === 0 ? null : Math.max(0, Math.min(...ciertos));
}

/** Lo que la orden ya retuvo en ese recibo más lo que ya se le pasó de él. */
async function yaEnElRecibo(destinoId: string, reciboId: string): Promise<number> {
  const { rows } = await transaccionEnCurso().execute<{ monto: string }>(sql`
    select (coalesce((select sum(l.monto) from planilla.lineas_de_recibo l
              where l.recibo_id = ${reciboId}::uuid and l.descuento_programado_id = ${destinoId}::uuid), 0)
      + coalesce((select sum(a.monto) from planilla.autorizaciones_de_embargos a
              join planilla.lineas_de_recibo l on l.id = a.linea_de_recibo_id
             where a.tipo = 'reasignar' and a.estado = 'autorizada' and a.orden_destino_id = ${destinoId}::uuid
               and l.recibo_id = ${reciboId}::uuid), 0))::text as monto`);
  return aCentavos(rows[0]!.monto);
}

export async function destinoDeReasignacion({
  destinoId,
  reciboId,
  reciboHasta,
}: PedidoDeDestino): Promise<DestinoDeReasignacion> {
  const [fila] = await transaccionEnCurso()
    .select()
    .from(descuentosProgramados)
    .where(eq(descuentosProgramados.id, destinoId));
  return { topeCentavos: await topeDe(fila!, reciboHasta), yaCentavos: await yaEnElRecibo(destinoId, reciboId) };
}
