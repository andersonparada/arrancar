import { and, desc, eq, gte, inArray, notInArray, or, sql } from 'drizzle-orm';
import type { FastifyPluginAsync } from 'fastify';
import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../../core/contratos/cuentas-por-cobrar-ventas.contratos.js';
import type { FiltroDeDocumentosParaLigar } from '../../core/contratos/documentos-para-ligar.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { VentaAmbigua } from '../dominio/errores-de-ventas.js';
import { certificacionesFel } from '../infraestructura/persistencia/certificaciones-fel.tablas.js';
import { facturasDeVentas } from '../infraestructura/persistencia/facturas-de-ventas.consulta.js';
import { ventas } from '../infraestructura/persistencia/ventas.tablas.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Por el id (así la manda la lista) o por el número impreso o el correlativo. */
function conEseNumero(numero: string) {
  if (UUID.test(numero)) return eq(ventas.id, numero);
  const correlativo = /^\d{1,9}$/.test(numero) ? Number(numero) : -1;
  return or(eq(ventas.numeroImpreso, numero), eq(ventas.numero, correlativo));
}

/** Hasta dos ventas vigentes con ese número impreso (o correlativo) y esa fecha: dos ya son ambiguas. */
function ventasConEseNumero({ numero, fecha }: { numero: string; fecha: string }) {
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
        conEseNumero(numero),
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
  const facturaId = (await facturaPorVenta([fila.ventaId])).get(fila.ventaId)?.facturaId ?? null;
  return { ...resto, facturaId, totalCentavos: aCentavos(total) };
}

/** La factura de cada una de esas ventas; las que no tienen no están. */
async function facturaPorVenta(ventaIds: string[]) {
  const pares = await facturasDeVentas({ ventaIds, facturaIds: [] });
  return new Map(pares.map((par) => [par.ventaId, par]));
}

const COLUMNAS_PARA_LIGAR = {
  documentoId: ventas.id,
  numero: sql<string>`coalesce(${certificacionesFel.serie} || '-' || ${certificacionesFel.numero}, ${ventas.numeroImpreso}, ${ventas.numero}::text)`,
  fechaEmision: ventas.fecha,
  cliente: ventas.nombreDelCliente,
  clienteId: ventas.clienteId,
  total: ventas.total,
  moneda: ventas.moneda,
};

/**
 * Las ventas vigentes y entregadas del cliente y las recientes, sin las ya ligadas; la seguridad por alcance de
 * `ventas` deja solo las de las cajas del operador.
 */
function consultaParaLigar(filtro: FiltroDeDocumentosParaLigar) {
  const { clienteId, desde, excluir, limite } = filtro;
  const delCliente = clienteId ? eq(ventas.clienteId, clienteId) : undefined;
  const orden = delCliente ? [desc(sql`coalesce(${delCliente}, false)`)] : [];
  return transaccionEnCurso()
    .select(COLUMNAS_PARA_LIGAR)
    .from(ventas)
    .leftJoin(certificacionesFel, eq(certificacionesFel.id, ventas.certificacionId))
    .where(
      and(
        eq(ventas.estado, 'vigente'),
        eq(ventas.entrega, 'entregada'),
        or(delCliente, gte(ventas.fecha, desde)),
        excluir.length > 0 ? notInArray(ventas.id, excluir) : undefined,
      ),
    )
    .orderBy(...orden, desc(ventas.fecha), desc(ventas.id))
    .limit(limite);
}

async function describirVentas(ids: string[]) {
  if (ids.length === 0) return null;
  const filas = await transaccionEnCurso()
    .select(COLUMNAS_PARA_LIGAR)
    .from(ventas)
    .leftJoin(certificacionesFel, eq(certificacionesFel.id, ventas.certificacionId))
    .where(inArray(ventas.id, ids));
  const facturas = await facturaPorVenta(ids);
  return filas.map(({ documentoId, numero, fechaEmision, cliente, clienteId, total, moneda }) => {
    const factura = facturas.get(documentoId)?.numero ?? null;
    return {
      ...{ documentoId, numero, fechaEmision, cliente, clienteId, moneda },
      factura: factura === numero ? null : factura,
      totalCentavos: aCentavos(total),
    };
  });
}

async function ventasParaLigar(filtro: FiltroDeDocumentosParaLigar) {
  const filas = await consultaParaLigar(filtro);
  return filas.map(({ total, clienteId, ...fila }) => ({
    ...fila,
    referencia: fila.documentoId,
    totalCentavos: aCentavos(total),
    delCliente: filtro.clienteId !== null && clienteId === filtro.clienteId,
  }));
}

/**
 * Atiende por el mediador la orden de Ganadería: buscar una venta vigente por su número impreso (o su correlativo) y su
 * fecha para ligarla a una venta de ganado. Solo lee; no tiene ruta HTTP ni pide permiso propio (lo exige la ruta de la
 * venta de ganado). Devuelve un plugin vacío para encajar en la lista de rutas del módulo.
 */
export function atenderOrdenesDeGanaderia(): FastifyPluginAsync {
  mediador.atender('cuentas-por-cobrar', 'cuentas-por-cobrar.obtener_venta', buscarVenta);
  mediador.atender('cuentas-por-cobrar', 'cuentas-por-cobrar.listar_ventas_para_ligar', ventasParaLigar);
  mediador.responder('cuentas-por-cobrar', 'ganaderia.documentos_ligados', ({ ids }) =>
    describirVentas(ids['cuentas-por-cobrar'] ?? []),
  );
  mediador.responder('cuentas-por-cobrar', 'ganaderia.facturas_de_las_ventas', facturasDeVentas);
  return async () => {};
}
