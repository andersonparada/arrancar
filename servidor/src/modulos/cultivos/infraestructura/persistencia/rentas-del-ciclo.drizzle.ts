import { and, asc, eq, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DevengoDeRenta, RentasDelCiclo } from '../../aplicacion/puertos/renta-en-especie.js';
import { productoDeLaRenta } from '../../dominio/producto-principal.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import { asignaciones } from './asignaciones.tablas.js';
import { productosDeCultivo } from './productos-de-cultivo.tablas.js';
import { rubros } from './rubros.tablas.js';

/** La renta en especie vigente de un ciclo, por contrato, con la seguridad por localidad de quien consulta. */
export class RentasDelCicloDrizzle implements RentasDelCiclo {
  async contratosConDevengos(cicloId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ contratoId: asignaciones.contratoId })
      .from(asignaciones)
      .where(this.devengosVigentes(cicloId));
    return filas.flatMap(({ contratoId }) => (contratoId ? [contratoId] : []));
  }

  async devengosDelContrato(entrada: { cicloId: string; contratoId: string }): Promise<DevengoDeRenta[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(asignaciones)
      .where(and(this.devengosVigentes(entrada.cicloId), eq(asignaciones.contratoId, entrada.contratoId)))
      .orderBy(asc(asignaciones.mes), asc(asignaciones.creadoEn));
    return filas.flatMap((fila) =>
      fila.mes && fila.cantidad && fila.valorUnitario && fila.articuloId
        ? [
            {
              asignacionId: fila.id,
              mes: fila.mes,
              cantidad: fila.cantidad,
              montoCentavos: aCentavos(fila.monto),
              valorUnitario: fila.valorUnitario,
              articuloId: fila.articuloId,
              rubroId: fila.rubroId,
            },
          ]
        : [],
    );
  }

  async productoDeLaRenta({
    cultivoId,
    ...destino
  }: {
    cultivoId: string;
    destinoId: string | null;
    articuloId: string | null;
  }) {
    const delCultivo = await transaccionEnCurso()
      .select({
        articuloId: productosDeCultivo.articuloId,
        papel: productosDeCultivo.papel,
        destinoId: productosDeCultivo.destinoId,
        precioDeReferencia: productosDeCultivo.precioDeReferencia,
      })
      .from(productosDeCultivo)
      .where(eq(productosDeCultivo.cultivoId, cultivoId));
    const producto = productoDeLaRenta(delCultivo, destino);
    return producto && { articuloId: producto.articuloId, precioDeReferencia: producto.precioDeReferencia };
  }

  async rubroDeArrendamiento(): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: rubros.id })
      .from(rubros)
      .where(and(sql`lower(${rubros.nombre}) = 'arrendamiento'`, eq(rubros.activo, true)))
      .limit(1);
    return fila?.id ?? null;
  }

  async descripcionDeArticulo(articuloId: string): Promise<{ nombre: string; unidad: string }> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: articulos.nombre, unidad: unidades.nombre })
      .from(articulos)
      .innerJoin(unidades, eq(articulos.unidadBaseId, unidades.id))
      .where(eq(articulos.id, articuloId));
    return fila ?? { nombre: 'el producto', unidad: 'unidades' };
  }

  private devengosVigentes(cicloId: string) {
    return and(
      eq(asignaciones.cicloId, cicloId),
      eq(asignaciones.origen, 'renta_en_especie'),
      eq(asignaciones.estado, 'vigente'),
    );
  }
}
