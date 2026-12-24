import { columnasDeDocumento } from './columnas-de-documento.js';
import { and, count, desc, eq, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  CastigoLeido,
  ConsultasDeCastigos,
  FiltroDeCastigos,
} from '../../aplicacion/puertos/puertos-de-castigos.js';
import { claseDelCargo } from '../../dominio/castigo.js';
import { regimenQueRige } from '../empresa-del-castigo.js';
import { castigos } from './castigos.tablas.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { castigoDeFila } from './repositorio-de-castigos.drizzle.js';

interface Fila {
  castigo: typeof castigos.$inferSelect;
  clienteNombre: string;
  serie: string | null;
  numeroDelDocumento: string;
  tipoDelDocumento: string;
  reciboDeOrigen: string | null;
}

const aLeido = async ({ castigo, ...resto }: Fila): Promise<CastigoLeido> => ({
  ...castigoDeFila(castigo),
  ...resto,
  regimenIsr: await regimenQueRige(castigo.regimenIsrDeLaEmpresa, castigo.fecha),
  clase: claseDelCargo({ tipo: resto.tipoDelDocumento }),
  motivoDeAnulacion: castigo.motivoDeAnulacion,
});

/** Una tras otra: comparten la conexión de la transacción. */
async function aLeidos(filas: Fila[]): Promise<CastigoLeido[]> {
  const leidos: CastigoLeido[] = [];
  for (const fila of filas) leidos.push(await aLeido(fila));
  return leidos;
}

/** La lista y la ficha de los castigos (RLS por empresa). */
export class ConsultasDeCastigosDrizzle implements ConsultasDeCastigos {
  async listar(filtro: FiltroDeCastigos, { pagina, limite }: { pagina: number; limite: number }) {
    const donde = and(
      filtro.clienteId ? eq(castigos.clienteId, filtro.clienteId) : undefined,
      filtro.cargoId ? eq(castigos.cargoId, filtro.cargoId) : undefined,
      filtro.estado ? eq(castigos.estado, filtro.estado) : undefined,
    );
    const filas = await this.seleccionar(donde)
      .orderBy(desc(castigos.fecha), desc(castigos.creadoEn))
      .limit(limite)
      .offset((pagina - 1) * limite);
    const [total] = await transaccionEnCurso().select({ total: count() }).from(castigos).where(donde);
    return { filas: await aLeidos(filas), total: total?.total ?? 0 };
  }

  async buscar(id: string): Promise<CastigoLeido | null> {
    const [fila] = await this.seleccionar(eq(castigos.id, id));
    return fila ? aLeido(fila) : null;
  }

  private seleccionar(donde: SQL | undefined) {
    return transaccionEnCurso()
      .select({
        castigo: castigos,
        clienteNombre: terceros.nombreMostrar,
        serie: documentos.serie,
        numeroDelDocumento: documentos.numero,
        tipoDelDocumento: documentos.tipo,
        reciboDeOrigen: columnasDeDocumento.reciboDeOrigen,
      })
      .from(castigos)
      .innerJoin(documentos, eq(documentos.id, castigos.cargoId))
      .innerJoin(clientes, eq(clientes.id, castigos.clienteId))
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(donde);
  }
}
