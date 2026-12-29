import { inArray } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ProductoParaVender } from '../../dominio/calculo-de-lineas.js';
import { enDiezmilesimas } from '../../dominio/reparto-de-combo.js';
import { componentesDeCombo } from './combos-y-menus.tablas.js';
import { productos } from './productos.tablas.js';

type Fila = typeof productos.$inferSelect;

const sinComponentes = (fila: Fila): ProductoParaVender => ({
  id: fila.id,
  nombre: fila.nombre,
  tipo: fila.tipo,
  descarga: fila.descarga,
  articuloId: fila.articuloId,
  precioEnCentavos: aCentavos(fila.precio),
  claseFiscal: fila.claseFiscal,
  escenarioDeExencion: fila.escenarioDeExencion,
  conceptoDeIngresoId: fila.conceptoDeIngresoId,
  activo: fila.activo,
  componentes: [],
  precioPactado: fila.precioAlVender,
  fueraDeBodega: fila.fueraDeBodega,
});

/** Lee los productos pedidos con los componentes de sus combos, con la seguridad por empresa de la transacción. */
export class ProductosParaVenderDrizzle {
  async leer(ids: readonly string[]): Promise<ProductoParaVender[]> {
    if (ids.length === 0) return [];
    const filas = await this.productosPorId([...ids]);
    const combos = filas.filter((fila) => fila.tipo === 'combo').map((fila) => fila.id);
    const enlaces = combos.length
      ? await transaccionEnCurso().select().from(componentesDeCombo).where(inArray(componentesDeCombo.comboId, combos))
      : [];
    const hijos = await this.productosPorId([...new Set(enlaces.map((enlace) => enlace.productoId))]);
    const porId = new Map(hijos.map((hijo) => [hijo.id, sinComponentes(hijo)]));
    return filas.map((fila) => ({
      ...sinComponentes(fila),
      componentes: enlaces
        .filter((enlace) => enlace.comboId === fila.id && porId.has(enlace.productoId))
        .map((enlace) => ({
          producto: porId.get(enlace.productoId)!,
          cantidadEnDiezmilesimas: enDiezmilesimas(enlace.cantidad),
        })),
    }));
  }

  private async productosPorId(ids: string[]): Promise<Fila[]> {
    if (ids.length === 0) return [];
    return transaccionEnCurso().select().from(productos).where(inArray(productos.id, ids));
  }
}
