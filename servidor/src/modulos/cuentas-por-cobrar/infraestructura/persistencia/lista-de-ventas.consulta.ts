import { and, count, desc, eq, gte, lte, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  FiltroDeVentas,
  PaginacionDeVentas,
  PaginaDeVentasDto,
} from '../../aplicacion/dto/lista-de-ventas.dto.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';
import { ventas } from './ventas.tablas.js';

/** Lo devuelto de la venta que sigue vigente. */
export const devueltoDe = sql<string>`coalesce((select sum(dv.total) from cuentas_por_cobrar.devoluciones_de_venta dv
  where dv.venta_id = ${ventas}.id and dv.estado = 'vigente'), 0)::numeric(14,2)::text`;

/** El número con que la persona reconoce la venta: el de su factura y, sin ella, el del comprobante. */
const numeroQueSeVe = sql<string>`coalesce(${certificacionesFel.serie} || '-' || ${certificacionesFel.numero}, ${ventas.numeroImpreso}, ${ventas.numero}::text)`;

/** «jose» encuentra «José»: se busca sin mayúsculas ni tildes, y sin que `%` o `_` sean comodines. */
const contiene = (valor: SQL | typeof ventas.nombreDelCliente, buscado: string): SQL =>
  sql`strpos(translate(lower(${valor}), 'áéíóúü', 'aeiouu'), translate(lower(${buscado}), 'áéíóúü', 'aeiouu')) > 0`;

const condicionesDe = ({ desde, hasta, numero, cliente, estado }: FiltroDeVentas) => [
  desde ? gte(ventas.fecha, desde) : undefined,
  hasta ? lte(ventas.fecha, hasta) : undefined,
  numero ? contiene(numeroQueSeVe, numero) : undefined,
  cliente ? contiene(ventas.nombreDelCliente, cliente) : undefined,
  estado ? eq(ventas.estado, estado) : undefined,
];

const laFactura = eq(certificacionesFel.id, ventas.certificacionId);

async function cuantas(donde: SQL | undefined): Promise<number> {
  const [cuenta] = await transaccionEnCurso()
    .select({ total: count() })
    .from(ventas)
    .leftJoin(certificacionesFel, laFactura)
    .where(donde);
  return cuenta?.total ?? 0;
}

const COLUMNAS_DE_LA_LISTA = {
  id: ventas.id,
  fecha: ventas.fecha,
  numero: numeroQueSeVe,
  conFactura: sql<boolean>`${certificacionesFel.id} is not null`,
  nombreDelCliente: ventas.nombreDelCliente,
  total: ventas.total,
  devuelto: devueltoDe,
  neto: sql<string>`(${ventas.total} - (${devueltoDe})::numeric)::numeric(14,2)::text`,
  estado: ventas.estado,
  entrega: ventas.entrega,
};

/**
 * Las ventas, las más nuevas primero. No filtra por caja: lo hace la seguridad por alcance de `ventas` (cada quien ve
 * sus cajas y, en la directa, sus propias ventas), igual que en la ficha.
 */
export async function listarVentas(
  filtro: FiltroDeVentas,
  { pagina, limite }: PaginacionDeVentas,
): Promise<PaginaDeVentasDto> {
  const donde = and(...condicionesDe(filtro));
  const filas = await transaccionEnCurso()
    .select(COLUMNAS_DE_LA_LISTA)
    .from(ventas)
    .leftJoin(certificacionesFel, laFactura)
    .where(donde)
    .orderBy(desc(ventas.fecha), desc(ventas.vendidaEn), desc(ventas.id))
    .limit(limite)
    .offset((pagina - 1) * limite);
  return { filas, total: await cuantas(donde) };
}
