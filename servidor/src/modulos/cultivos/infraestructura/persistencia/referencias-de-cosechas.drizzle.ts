import { and, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { cuentas } from '../../../contabilidad/infraestructura/persistencia/cuentas.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import type { ProductoParaCosechar, ReferenciasDeCosechas } from '../../aplicacion/puertos/cosechas.js';
import { CosechaInvalida } from '../../dominio/errores-de-cosechas.js';
import { escalar } from '../../dominio/medicion-de-cosecha.js';
import { productosDeCultivo } from './productos-de-cultivo.tablas.js';

/** Lo que una cosecha comprueba de otros registros, buscado por la RLS de la empresa. */
export class ReferenciasDeCosechasDrizzle implements ReferenciasDeCosechas {
  async productosDelCultivo(cultivoId: string): Promise<ProductoParaCosechar[]> {
    return transaccionEnCurso()
      .select({
        articuloId: productosDeCultivo.articuloId,
        nombre: articulos.nombre,
        tipoDeInventario: articulos.tipoDeInventario,
        papel: productosDeCultivo.papel,
        destinoId: productosDeCultivo.destinoId,
        precioDeReferencia: productosDeCultivo.precioDeReferencia,
        costosDeVentaEstimados: productosDeCultivo.costosDeVentaEstimados,
        cuentaEnProduccion: productosDeCultivo.cuentaEnProduccion,
      })
      .from(productosDeCultivo)
      .innerJoin(articulos, eq(articulos.id, productosDeCultivo.articuloId))
      .where(eq(productosDeCultivo.cultivoId, cultivoId));
  }

  /** Una cuenta de resultados, activa y de detalle de la empresa (la contrapartida de «otros ingresos»). */
  async esCuentaDeResultados(cuentaId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: cuentas.id })
      .from(cuentas)
      .where(
        and(
          eq(cuentas.id, cuentaId),
          eq(cuentas.tipo, 'resultados'),
          eq(cuentas.naturaleza, 'acreedora'),
          eq(cuentas.esDeDetalle, true),
          eq(cuentas.activo, true),
        ),
      );
    return filas.length > 0;
  }

  /** La carencia más larga de las aplicaciones del ciclo, aunque el usuario no vea la bodega de algún insumo. */
  async carenciaDelCiclo(cicloId: string): Promise<string | null> {
    const resultado = await transaccionEnCurso().execute(
      sql`select cultivos.carencia_del_ciclo(${cicloId}::uuid)::text as hasta`,
    );
    return (resultado.rows[0] as { hasta: string | null } | undefined)?.hasta ?? null;
  }

  /** Toneladas a la unidad base: cantidad × factor de la tonelada ÷ factor de la base, ambos hacia la libra de referencia. */
  async toneladasABase(articuloId: string, toneladas: string): Promise<string> {
    const bd = transaccionEnCurso();
    const [base] = await bd
      .select({ factor: unidades.factorALaReferencia, magnitud: unidades.magnitud })
      .from(articulos)
      .innerJoin(unidades, eq(unidades.id, articulos.unidadBaseId))
      .where(eq(articulos.id, articuloId));
    const [tonelada] = await bd
      .select({ factor: unidades.factorALaReferencia })
      .from(unidades)
      .where(and(eq(unidades.magnitud, 'masa'), sql`upper(${unidades.simbolo}) = 'T'`));
    if (base?.magnitud !== 'masa' || !base.factor || !tonelada?.factor)
      throw new CosechaInvalida(
        'Medir por volumen pide que el producto se mida por masa y que la empresa tenga la unidad «tonelada» (símbolo t).',
      );
    const enBase =
      (escalar(toneladas, 4) * escalar(tonelada.factor, 8) * 2n + escalar(base.factor, 8)) /
      (escalar(base.factor, 8) * 2n);
    const texto = enBase.toString().padStart(5, '0');
    return `${texto.slice(0, -4)}.${texto.slice(-4)}`;
  }
}
