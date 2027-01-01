import { and, eq, inArray } from 'drizzle-orm';
import { cuentaModulos } from '../../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { configuracion } from '../../../core/configuracion/contexto.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import type {
  ClienteParaVender,
  ConsultasParaVender,
  FotoFiscalDeLaEmpresa,
  FuncionesDeLaEmpresa,
} from '../../aplicacion/puertos/puertos-de-ventas.js';
import type { ProductoParaVender } from '../../dominio/calculo-de-lineas.js';
import type { MenusDelDia } from '../../dominio/precio-del-menu.js';
import type { PropiedadesDeMedioDePago } from '../../dominio/medio-de-pago.js';
import { menusActivos } from './menus-para-vender.drizzle.js';
import { mediosDePago } from './catalogos-de-caja.tablas.js';
import { mapeadorDeMedioDePago } from './medio-de-pago.mapeador.js';
import { FotoFiscalDeLaEmpresaDrizzle } from './foto-fiscal-de-la-empresa.drizzle.js';
import { funcionesDeEmpresa } from './funciones-de-empresa.tablas.js';
import { ProductosParaVenderDrizzle } from './productos-para-vender.drizzle.js';
import { ReferenciasDeFormaDrizzle } from './referencias-de-forma.drizzle.js';
import { turnos } from './turnos.tablas.js';

/**
 * Lo que una venta lee fuera de sí misma. Todo con la seguridad de la transacción: lo que el operador no ve, no existe.
 * Las tablas de Inventarios y de Terceros se leen aunque esos módulos estén apagados (`usaTablasDe`).
 */
export class ConsultasParaVenderDrizzle implements ConsultasParaVender {
  private readonly productosLeidos = new ProductosParaVenderDrizzle();
  private readonly referencias = new ReferenciasDeFormaDrizzle();

  /** Lee la fila con la transacción en curso, después del candado compartido que toma la guardia. */
  async funciones(): Promise<FuncionesDeLaEmpresa | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        caja: funcionesDeEmpresa.caja,
        credito: funcionesDeEmpresa.credito,
        cartera: funcionesDeEmpresa.cartera,
        controlDeExistencias: funcionesDeEmpresa.controlDeExistencias,
      })
      .from(funcionesDeEmpresa)
      .limit(1);
    return fila ?? null;
  }

  inventariosContratados(cuentaId: string): Promise<boolean> {
    return this.moduloContratado(cuentaId, 'inventarios');
  }

  produccionContratada(cuentaId: string): Promise<boolean> {
    return this.moduloContratado(cuentaId, 'produccion');
  }

  bancosContratados(cuentaId: string): Promise<boolean> {
    return this.moduloContratado(cuentaId, 'bancos');
  }

  async topeDeCobroDirectoEnCentavos(destino: { cuentaId: string; empresaId: string }): Promise<number> {
    const tope = await configuracion.lector.obtener('cuentas-por-cobrar.cobros.tope_directo', destino);
    return Math.round(Number(tope) * 100);
  }

  async pedidosHabilitados(destino: { cuentaId: string; empresaId: string }): Promise<boolean> {
    return Boolean(await configuracion.lector.obtener('cuentas-por-cobrar.pedidos.habilitados', destino));
  }

  private async moduloContratado(cuentaId: string, clave: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ clave: cuentaModulos.moduloClave })
      .from(cuentaModulos)
      .where(and(eq(cuentaModulos.cuentaId, cuentaId), eq(cuentaModulos.moduloClave, clave)));
    return fila !== undefined;
  }

  /** `for share`: quien cierra el turno espera a que termine la venta en curso. */
  async turnoAbierto(cajaId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: turnos.id })
      .from(turnos)
      .where(and(eq(turnos.cajaId, cajaId), eq(turnos.estado, 'abierto')))
      .for('share');
    return fila?.id ?? null;
  }

  productos(ids: readonly string[]): Promise<ProductoParaVender[]> {
    return this.productosLeidos.leer(ids);
  }

  menus(ids: readonly string[], fecha: string): Promise<MenusDelDia> {
    return menusActivos(ids, fecha);
  }

  async mediosDePago(ids: readonly string[]): Promise<PropiedadesDeMedioDePago[]> {
    if (ids.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select()
      .from(mediosDePago)
      .where(inArray(mediosDePago.id, [...ids]));
    return filas.map((fila) => mapeadorDeMedioDePago.aEntidad(fila).instantanea());
  }

  estaInscrita(empresaId: string): Promise<boolean> {
    return this.referencias.estaInscrita(empresaId);
  }

  fotoFiscalDeLaEmpresa(empresaId: string, fecha: string): Promise<FotoFiscalDeLaEmpresa> {
    return new FotoFiscalDeLaEmpresaDrizzle().de(empresaId, fecha);
  }

  async cliente(clienteId: string): Promise<ClienteParaVender | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: terceros.nombreMostrar, nit: terceros.nit, dpi: terceros.dpi })
      .from(clientes)
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(eq(clientes.id, clienteId));
    if (!fila) return null;
    return { nombre: fila.nombre, consumidorFinal: fila.nit === 'CF' || (!fila.nit && !fila.dpi) };
  }
}
