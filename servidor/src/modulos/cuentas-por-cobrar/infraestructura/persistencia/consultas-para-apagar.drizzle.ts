import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasParaApagar } from '../../aplicacion/puertos/puertos-para-apagar.js';
import type { SaldosDeLaCartera } from '../../dominio/errores-de-funciones.js';
import { conChequeRechazado } from './pago-con-cheque-rechazado.sql.js';
import { SALDOS_DE_LA_CARTERA } from './saldos-de-la-cartera.consulta.js';

const TURNOS_ABIERTOS = sql`select count(*)::int as n from cuentas_por_cobrar.turnos where estado = 'abierto'`;

const PEDIDOS_POR_COBRAR = sql`
  select count(*)::int as n from cuentas_por_cobrar.ventas v
  where v.estado = 'vigente' and v.entrega = 'pendiente' and v.condicion <> 'credito' and v.clase_de_caja <> 'directa'
    and v.total > coalesce((select sum(p.monto) from cuentas_por_cobrar.pagos_de_venta p
      where p.venta_id = v.id and p.vigente and not ${conChequeRechazado('p')}), 0)`;

const MOVIMIENTOS_EN_TRANSITO = sql`
  select count(*)::int as n from cuentas_por_cobrar.movimientos_de_caja
  where estado = 'vigente' and confirmacion = 'en_transito'`;

/** Por cada caja con turnos, su último turno cerrado: si el arqueo de cierre contó efectivo o cheques, quedaron sin retirar. */
const CAJAS_CON_EFECTIVO_SIN_RETIRAR = sql`
  select count(*)::int as n from (
    select distinct on (t.caja_id) a.efectivo_contado, a.cheques_contados
    from cuentas_por_cobrar.turnos t
    join cuentas_por_cobrar.arqueos a on a.turno_id = t.id and a.clase = 'de_cierre' and a.estado = 'vigente'
    where t.estado = 'cerrado'
    order by t.caja_id, t.cerrado_en desc
  ) ultimo where ultimo.efectivo_contado > 0 or ultimo.cheques_contados > 0`;

const DESCARGAS_PENDIENTES = sql`
  select count(*)::int as n
  from cuentas_por_cobrar.lineas_de_venta l
  join cuentas_por_cobrar.ventas v on v.id = l.venta_id and v.empresa_id = l.empresa_id
  where v.estado = 'vigente'
    and (l.estado_de_descarga = 'pendiente' or (v.entrega = 'pendiente' and l.descarga <> 'ninguna'))`;

const HAY_EXISTENCIAS = sql`
  select exists (select 1 from inventarios.saldos_de_articulos where cantidad > 0) as hay`;

async function filaDe<Fila>(consulta: SQL): Promise<Fila> {
  const { rows } = await transaccionEnCurso().execute(consulta);
  return rows[0] as Fila;
}

const contar = async (consulta: SQL): Promise<number> => (await filaDe<{ n: number }>(consulta)).n;

/**
 * Lo que se mira antes de apagar una función (§24.3), en la transacción de quien las cambia. Las consultas de caja
 * y de ventas pasan por la seguridad por cajas: el caso de uso exige antes que quien configura vea todas.
 */
export class ConsultasParaApagarDrizzle implements ConsultasParaApagar {
  turnosAbiertos = (): Promise<number> => contar(TURNOS_ABIERTOS);

  movimientosEnTransito = (): Promise<number> => contar(MOVIMIENTOS_EN_TRANSITO);

  cajasConEfectivoSinRetirar = (): Promise<number> => contar(CAJAS_CON_EFECTIVO_SIN_RETIRAR);

  pedidosPorCobrarEnTurno = (): Promise<number> => contar(PEDIDOS_POR_COBRAR);

  descargasPendientes = (): Promise<number> => contar(DESCARGAS_PENDIENTES);

  async hayExistencias(): Promise<boolean> {
    return (await filaDe<{ hay: boolean }>(HAY_EXISTENCIAS)).hay;
  }

  async saldosDeLaCartera(): Promise<SaldosDeLaCartera> {
    const fila = await filaDe<{ clientes: number; por_cobrar: string; a_favor: string }>(SALDOS_DE_LA_CARTERA);
    return {
      clientes: fila.clientes,
      porCobrarCentavos: aCentavos(fila.por_cobrar),
      aFavorCentavos: aCentavos(fila.a_favor),
    };
  }
}
