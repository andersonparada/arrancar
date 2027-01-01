/**
 * Las cosas pedidas con sus cantidades, como las entrega la función de la base (ve todas las localidades de la empresa),
 * y el nombre de su proveedor.
 */
import { eq, inArray, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { aDiezmilesimas } from '../../dominio/cantidades.js';
import type { DestinoDelCosto } from '../../dominio/linea-de-orden.js';
import type { LineaPedidaGuardada } from '../../dominio/lo-pedido.js';

type Cantidad =
  | 'pedida'
  | 'cerrada'
  | 'por_recibos'
  | 'directa'
  | 'facturada'
  | 'devuelta_con_reposicion'
  | 'devuelta_sin_reposicion'
  | 'ligada_en_bodega'
  | 'sin_precio_recibida';

type Fila = {
  linea_id: string;
  proveedor_id: string;
  concepto_id: string;
  destino: DestinoDelCosto;
  entra_a_bodega: boolean;
  fecha: string;
  enviada_en: string;
  total: string;
  costo: string;
  tipo_oficial: string;
  sin_precio: boolean;
  sin_ligar: boolean;
} & Record<Cantidad, string>;

async function nombresDe(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const filas = await transaccionEnCurso()
    .select({ id: proveedores.id, nombre: terceros.nombreMostrar })
    .from(proveedores)
    .innerJoin(terceros, eq(terceros.id, proveedores.terceroId))
    .where(inArray(proveedores.id, ids));
  return new Map(filas.map((f) => [f.id, f.nombre]));
}

function cantidadesDe(fila: Fila) {
  const de = (columna: Cantidad) => aDiezmilesimas(fila[columna]);
  return {
    entraABodega: fila.entra_a_bodega,
    pedida: de('pedida'),
    cerrada: de('cerrada'),
    porRecibos: de('por_recibos'),
    directa: de('directa'),
    facturada: de('facturada'),
    devueltaConReposicion: de('devuelta_con_reposicion'),
    devueltaSinReposicion: de('devuelta_sin_reposicion'),
    ligadaEnBodega: de('ligada_en_bodega'),
    sinPrecio: de('sin_precio_recibida'),
  };
}

export async function lineasPedidas(): Promise<LineaPedidaGuardada[]> {
  const { rows } = await transaccionEnCurso().execute<Fila>(sql`select * from compras.pedido_para_presupuesto()`);
  const nombres = await nombresDe([...new Set(rows.map((f) => f.proveedor_id))]);
  return rows.map((fila) => ({
    lineaId: fila.linea_id,
    proveedorId: fila.proveedor_id,
    proveedor: nombres.get(fila.proveedor_id) ?? 'Proveedor',
    conceptoId: fila.concepto_id,
    destino: fila.destino,
    fecha: String(fila.fecha).slice(0, 10),
    enviadaEn: fila.enviada_en,
    totalCentavos: aCentavos(fila.total),
    costoCentavos: aCentavos(fila.costo),
    tipoOficial: Number(fila.tipo_oficial),
    sinPrecio: fila.sin_precio,
    sinLigar: fila.sin_ligar,
    cantidades: cantidadesDe(fila),
  }));
}
