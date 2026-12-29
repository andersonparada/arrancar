import { and, asc, count, desc, eq, getTableColumns, gte, lte, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  CompensacionLeida,
  ConsultasDeCompensaciones,
  FiltroDeCompensaciones,
  RenglonLeido,
} from '../../aplicacion/puertos/puertos-de-compensaciones.js';
import { compensaciones, compensacionesRenglones } from './compensaciones.tablas.js';
import { diaDeGuatemala, nombreDeUsuario } from './reportes-de-ventas/comunes.sql.js';

const condiciones = ({ clienteId, estado, desde, hasta }: FiltroDeCompensaciones): SQL | undefined =>
  and(
    clienteId ? eq(compensaciones.clienteId, clienteId) : undefined,
    estado ? eq(compensaciones.estado, estado) : undefined,
    desde ? gte(compensaciones.fecha, desde) : undefined,
    hasta ? lte(compensaciones.fecha, hasta) : undefined,
  );

type Fila = typeof compensaciones.$inferSelect & {
  nombre: string;
  nit: string | null;
  registradaEl: string;
  registradaPor: string | null;
  anuladaPor: string | null;
};

const aLeida = ({ monto, sumaDelMes, ...fila }: Fila): CompensacionLeida => ({
  ...fila,
  montoCentavos: aCentavos(monto),
  sumaDelMesCentavos: sumaDelMes === null ? null : aCentavos(sumaDelMes),
});

/** La lista y la ficha de las compensaciones (RLS por empresa). */
export class ConsultasDeCompensacionesDrizzle implements ConsultasDeCompensaciones {
  async listar(filtro: FiltroDeCompensaciones, { pagina, limite }: { pagina: number; limite: number }) {
    const donde = condiciones(filtro);
    const filas = await this.seleccionar(donde)
      .orderBy(desc(compensaciones.fecha), desc(compensaciones.creadoEn))
      .limit(limite)
      .offset((pagina - 1) * limite);
    const [total] = await transaccionEnCurso().select({ total: count() }).from(compensaciones).where(donde);
    return { filas: filas.map(aLeida), total: total?.total ?? 0 };
  }

  async buscar(id: string): Promise<CompensacionLeida | null> {
    const [fila] = await this.seleccionar(eq(compensaciones.id, id));
    return fila ? aLeida(fila) : null;
  }

  async renglones(id: string): Promise<RenglonLeido[]> {
    const filas = await transaccionEnCurso()
      .select({
        ...getTableColumns(compensacionesRenglones),
        autorizadoPorNombre: sql<string | null>`${nombreDeUsuario('compensaciones_renglones.autorizado_por')}`,
      })
      .from(compensacionesRenglones)
      .where(eq(compensacionesRenglones.compensacionId, id))
      .orderBy(asc(compensacionesRenglones.lado), asc(compensacionesRenglones.etiqueta));
    return filas.map(({ monto, saldoAnterior, retencion, ...fila }) => ({
      ...fila,
      montoCentavos: aCentavos(monto),
      saldoAnteriorCentavos: aCentavos(saldoAnterior),
      retencionCentavos: aCentavos(retencion),
    }));
  }

  private seleccionar(donde: SQL | undefined) {
    return transaccionEnCurso()
      .select({
        ...getTableColumns(compensaciones),
        nombre: terceros.nombreMostrar,
        nit: terceros.nit,
        registradaEl: sql<string>`${diaDeGuatemala('compensaciones.creado_en')}::text`,
        registradaPor: sql<string | null>`${nombreDeUsuario('compensaciones.creado_por')}`,
        anuladaPor: sql<string | null>`${nombreDeUsuario('compensaciones.anulado_por')}`,
      })
      .from(compensaciones)
      .innerJoin(clientes, eq(clientes.id, compensaciones.clienteId))
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(donde);
  }
}
