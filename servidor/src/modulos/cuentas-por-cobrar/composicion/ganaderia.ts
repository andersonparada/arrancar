import { and, eq, or } from 'drizzle-orm';
import type { FastifyPluginAsync } from 'fastify';
import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../../core/contratos/cuentas-por-cobrar-ventas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { VentaAmbigua } from '../dominio/errores-de-ventas.js';
import { ventas } from '../infraestructura/persistencia/ventas.tablas.js';

/** Hasta dos ventas vigentes con ese número impreso (o correlativo) y esa fecha: dos ya son ambiguas. */
function ventasConEseNumero({ numero, fecha }: { numero: string; fecha: string }) {
  const correlativo = /^\d{1,9}$/.test(numero) ? Number(numero) : -1;
  return transaccionEnCurso()
    .select({
      ventaId: ventas.id,
      fecha: ventas.fecha,
      cliente: ventas.nombreDelCliente,
      total: ventas.total,
      moneda: ventas.moneda,
    })
    .from(ventas)
    .where(
      and(
        or(eq(ventas.numeroImpreso, numero), eq(ventas.numero, correlativo)),
        eq(ventas.fecha, fecha),
        eq(ventas.estado, 'vigente'),
        // Un pedido no se liga a una venta de ganado hasta entregarlo.
        eq(ventas.entrega, 'entregada'),
      ),
    )
    .limit(2);
}

/** La venta vigente con ese número impreso (o correlativo) y esa fecha, vista desde Ganadería. */
async function buscarVenta(datos: { numero: string; fecha: string }) {
  const filas = await ventasConEseNumero(datos);
  if (filas.length > 1)
    throw new VentaAmbigua(
      'Hay más de una venta con ese número en esa fecha: use el número impreso completo de la serie.',
    );
  const [fila] = filas;
  if (!fila) return null;
  const { total, ...resto } = fila;
  return { ...resto, totalCentavos: aCentavos(total) };
}

/**
 * Atiende por el mediador la orden de Ganadería: buscar una venta vigente por su número impreso (o su correlativo) y su
 * fecha para ligarla a una venta de ganado. Solo lee; no tiene ruta HTTP ni pide permiso propio (lo exige la ruta de la
 * venta de ganado). Devuelve un plugin vacío para encajar en la lista de rutas del módulo.
 */
export function atenderOrdenesDeGanaderia(): FastifyPluginAsync {
  mediador.atender('cuentas-por-cobrar', 'cuentas-por-cobrar.obtener_venta', buscarVenta);
  return async () => {};
}
