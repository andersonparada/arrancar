import { and, eq } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { combustibles } from '../../../libro-de-compras/infraestructura/persistencia/combustibles.tablas.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  EntradaPorFacturarDto,
  FiltrosDeEntradasPorFacturar,
  OpcionesParaAnotar,
} from '../../aplicacion/dto/entrada-por-facturar.dto.js';
import type { ConsultasDeEntradasPorFacturar } from '../../aplicacion/puertos/entradas-por-facturar.js';
import { armarEntradas } from './armado-de-entradas.consulta.js';
import { ConsultasDeDocumentosDrizzle } from './consultas-de-documentos.drizzle.js';
import { idsDeEntradasPendientes, proveedoresConEntradasPendientes } from './entradas-pendientes.consulta.js';

/** Las entradas por facturar; la seguridad por bodega de los documentos limita lo que cada quien ve. */
export class ConsultasDeEntradasPorFacturarDrizzle implements ConsultasDeEntradasPorFacturar {
  private readonly consultas = new ConsultasDeDocumentosDrizzle();

  /** Todo lo pendiente, sin tope, y con `soloPendientes` en falso además las más recientes. */
  async listar(filtros: FiltrosDeEntradasPorFacturar): Promise<EntradaPorFacturarDto[]> {
    const { soloPendientes, ...pedidos } = filtros;
    const clase = 'entrada_por_facturar' as const;
    const recientes = soloPendientes ? [] : await this.consultas.listar({ ...pedidos, clase });
    const yaEstan = new Set(recientes.map((d) => d.id));
    const faltan = (await idsDeEntradasPendientes(pedidos)).filter((id) => !yaEstan.has(id));
    // Las que faltan son más viejas que las recientes: al final se conserva el orden.
    const viejas = faltan.length > 0 ? await this.consultas.listar({ clase, ids: faltan }) : [];
    return armarEntradas([...recientes, ...viejas]);
  }

  proveedoresConPendiente(): Promise<string[]> {
    return proveedoresConEntradasPendientes();
  }

  async obtener(documentoId: string): Promise<EntradaPorFacturarDto> {
    const documento = await this.consultas.obtener(documentoId);
    if (documento.clase !== 'entrada_por_facturar') throw new RecursoNoEncontrado('La entrada');
    return (await armarEntradas([documento]))[0]!;
  }

  async opciones(): Promise<OpcionesParaAnotar> {
    const transaccion = transaccionEnCurso();
    const deProveedores = await transaccion
      .select({ id: proveedores.id, nombre: terceros.nombreMostrar })
      .from(proveedores)
      .innerJoin(terceros, eq(terceros.id, proveedores.terceroId))
      .where(and(eq(proveedores.activo, true), eq(terceros.activo, true)))
      .orderBy(terceros.nombreMostrar);
    const deCombustibles = await transaccion
      .select({ id: combustibles.id, nombre: combustibles.nombre })
      .from(combustibles)
      .where(eq(combustibles.activo, true))
      .orderBy(combustibles.nombre);
    return { proveedores: deProveedores, combustibles: deCombustibles };
  }
}
