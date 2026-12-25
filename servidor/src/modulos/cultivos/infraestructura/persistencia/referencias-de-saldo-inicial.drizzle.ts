import { and, asc, eq, isNull, lt, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CompraAnteriorDto } from '../../aplicacion/dto/saldo-inicial.dto.js';
import type { PedidoDeComprasAnteriores, ReferenciasDeSaldoInicial } from '../../aplicacion/puertos/carga-inicial.js';
import { asignaciones } from './asignaciones.tablas.js';
import { ReferenciasDeLaboresDrizzle } from './referencias-de-labores.drizzle.js';
import { ReferenciasDeSiembrasDrizzle } from './referencias-de-siembras.drizzle.js';
import { RepositorioDeComprasYaContadasDrizzle } from './repositorio-de-compras-ya-contadas.drizzle.js';
import { rubros } from './rubros.tablas.js';

/** Lo que el saldo inicial mira de otros registros, por la RLS de la empresa (lo que la traspasa son funciones). */
export class ReferenciasDeSaldoInicialDrizzle implements ReferenciasDeSaldoInicial {
  private readonly labores = new ReferenciasDeLaboresDrizzle();
  private readonly siembras = new ReferenciasDeSiembrasDrizzle();
  private readonly marcas = new RepositorioDeComprasYaContadasDrizzle();

  rubroActivo(rubroId: string): Promise<boolean> {
    return this.labores.rubroActivo(rubroId);
  }

  async nombreDeRubro(rubroId: string): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: rubros.nombre })
      .from(rubros)
      .where(eq(rubros.id, rubroId));
    return fila?.nombre ?? '';
  }

  estaEnDivisionVigente(cicloId: string): Promise<boolean> {
    return this.siembras.estaEnDivisionVigente(cicloId);
  }

  async conRegistrosPropios(cicloId: string): Promise<boolean> {
    const resultado = await transaccionEnCurso().execute<{ tiene: boolean }>(
      sql`select cultivos.ciclo_con_registros_propios(${cicloId}::uuid) as tiene`,
    );
    return resultado.rows[0]?.tiene === true;
  }

  marcadoComoYaContado(cicloId: string): Promise<number> {
    return this.marcas.marcadoVigente(cicloId);
  }

  async cosechasSinCosto(cicloId: string): Promise<number> {
    const resultado = await transaccionEnCurso().execute<{ cantidad: number }>(
      sql`select cultivos.cosechas_sin_costo(${cicloId}::uuid) as cantidad`,
    );
    return Number(resultado.rows[0]?.cantidad ?? 0);
  }

  async comprasAnteriores(pedido: PedidoDeComprasAnteriores): Promise<CompraAnteriorDto[]> {
    const { cicloId, localidadId, antesDe } = pedido;
    const filas = await transaccionEnCurso()
      .select({
        ...{ asignacionId: asignaciones.id, anio: asignaciones.anio, numero: asignaciones.numero },
        ...{ cicloId: asignaciones.cicloId, fechaDelOrigen: asignaciones.fechaDelOrigen, fecha: asignaciones.fecha },
        ...{ rubroId: asignaciones.rubroId, rubroNombre: rubros.nombre, monto: asignaciones.monto },
      })
      .from(asignaciones)
      .innerJoin(rubros, eq(rubros.id, asignaciones.rubroId))
      .where(
        and(
          eq(asignaciones.estado, 'vigente'),
          eq(asignaciones.origen, 'linea_de_compra'),
          lt(asignaciones.fechaDelOrigen, antesDe),
          or(
            eq(asignaciones.cicloId, cicloId),
            and(isNull(asignaciones.cicloId), eq(asignaciones.localidadId, localidadId)),
          ),
        ),
      )
      .orderBy(asc(asignaciones.fechaDelOrigen), asc(asignaciones.anio), asc(asignaciones.numero));
    return filas.map(({ cicloId: destino, ...fila }) => ({ ...fila, destino: destino === null ? 'bolsa' : 'ciclo' }));
  }
}
