import { sql } from 'drizzle-orm';
import '../../../core/contratos/bancos-movimientos-ligados.contratos.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { mediador } from '../../../core/mediador/contexto.js';
import type { MovimientoParaPagar, MovimientosParaPagar } from '../../aplicacion/puertos/puertos-de-pagos.js';

type Fila = Record<'monto' | 'aplicado', string> &
  Pick<MovimientoParaPagar, 'movimientoId' | 'fecha' | 'tipo' | 'conceptoId' | 'terceroId' | 'moneda'> &
  Pick<MovimientoParaPagar, 'anulado' | 'deOtroOrigen' | 'repartido' | 'marcadoParaCuentasPorPagar'>;

const consulta = (movimientoId: string) => sql`
  select m.id as "movimientoId", m.fecha::text as fecha, m.tipo, m.monto::text as monto, m.concepto_id as "conceptoId",
         m.tercero_id as "terceroId", m.moneda,
         (m.anulado_en is not null or m.revertido_en is not null) as anulado,
         (m.modulo_de_origen is not null or m.transferencia_id is not null or m.revierte_a_id is not null
           or m.saldo_inicial) as "deOtroOrigen",
         exists (select 1 from bancos.desglose_de_movimientos x where x.movimiento_id = m.id) as repartido,
         exists (select 1 from bancos.conceptos c
                  where c.id = m.concepto_id and c.clave_de_sistema = 'pago_a_proveedor') as "marcadoParaCuentasPorPagar",
         (select coalesce(sum(p.monto), 0) from libro_de_compras.pagos_de_documentos p
           where p.movimiento_bancario_id = m.id and p.estado = 'vigente')::text as aplicado
    from bancos.movimientos m
   where m.id = ${movimientoId}`;

export class MovimientosParaPagarDrizzle implements MovimientosParaPagar {
  async bloquear(movimientoId: string): Promise<MovimientoParaPagar | null> {
    const transaccion = transaccionEnCurso();
    // El candado va en su propia sentencia: así la suma de después ya ve lo que confirmó quien lo tenía antes.
    await transaccion.execute(sql`select 1 from bancos.movimientos where id = ${movimientoId} for update`);
    const { rows } = await transaccion.execute(consulta(movimientoId));
    const fila = rows[0] as unknown as Fila | undefined;
    return fila ? { ...fila, monto: aCentavos(fila.monto), aplicado: aCentavos(fila.aplicado) } : null;
  }

  async ligadoFuera(operador: Operador, movimientoId: string): Promise<boolean> {
    const respuestas = await mediador.preguntarATodosLosInstalados(operador, 'bancos.movimientos_ligados', {
      movimientoIds: [movimientoId],
      generadosPor: {},
    });
    return respuestas.some(
      ({ modulo, respuesta }) => modulo !== 'libro-de-compras' && respuesta.some((r) => r.impide.includes('anular')),
    );
  }
}
