import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conexiones } from '../../../facturacion-fel/infraestructura/persistencia/conexiones.tablas.js';
import type {
  FormaConCertificadorDto,
  RepositorioFormasConCertificador,
} from '../../aplicacion/puertos/puertos-de-formas-con-certificador.js';
import type { DatosDeFormaConCertificador } from '../../dominio/forma-con-certificador.js';
import { FormaConVentas } from '../../aplicacion/errores-de-forma.js';
import { formasDeVenta, formasPorCaja, formasPorUsuario } from './formas-de-venta.tablas.js';

const CON_CERTIFICADOR = eq(formasDeVenta.modoFel, 'certificador');

type Fila = typeof formasDeVenta.$inferSelect;
type Alcance = Pick<FormaConCertificadorDto, 'cajas' | 'usuarios'>;

/** Los checks de la tabla garantizan que una forma con certificador trae conexión, tipo y establecimiento. */
const aDto = (fila: Fila, { cajas, usuarios }: Alcance): FormaConCertificadorDto => ({
  id: fila.id,
  nombre: fila.nombre,
  activa: fila.activa,
  admiteCredito: fila.admiteCredito,
  conexionId: fila.conexionFelId!,
  tipoDte: fila.tipoDte as FormaConCertificadorDto['tipoDte'],
  localidadId: fila.localidadId!,
  aplicaATodasLasCajas: fila.aplicaATodasLasCajas,
  aplicaATodosLosUsuarios: fila.aplicaATodosLosUsuarios,
  cajas,
  usuarios,
});

const columnasDe = ({ conexionId, cajas: _cajas, usuarios: _usuarios, ...resto }: DatosDeFormaConCertificador) => ({
  ...resto,
  conexionFelId: conexionId,
});

async function alcanceDe(formaIds: string[]): Promise<(formaId: string) => Alcance> {
  if (formaIds.length === 0) return () => ({ cajas: [], usuarios: [] });
  const tx = transaccionEnCurso();
  const cajas = await tx
    .select({ formaId: formasPorCaja.formaId, id: formasPorCaja.cajaId })
    .from(formasPorCaja)
    .where(inArray(formasPorCaja.formaId, formaIds))
    .orderBy(asc(formasPorCaja.cajaId));
  const usuarios = await tx
    .select({ formaId: formasPorUsuario.formaId, id: formasPorUsuario.usuarioId })
    .from(formasPorUsuario)
    .where(inArray(formasPorUsuario.formaId, formaIds))
    .orderBy(asc(formasPorUsuario.usuarioId));
  const de = (filas: { formaId: string; id: string }[], formaId: string) =>
    filas.filter((fila) => fila.formaId === formaId).map((fila) => fila.id);
  return (formaId) => ({ cajas: de(cajas, formaId), usuarios: de(usuarios, formaId) });
}

async function escribirAlcance(empresaId: string, formaId: string, { cajas, usuarios }: Alcance): Promise<void> {
  const tx = transaccionEnCurso();
  const llaves = { formaId, empresaId };
  await tx.delete(formasPorCaja).where(eq(formasPorCaja.formaId, formaId));
  await tx.delete(formasPorUsuario).where(eq(formasPorUsuario.formaId, formaId));
  if (cajas.length > 0) await tx.insert(formasPorCaja).values(cajas.map((cajaId) => ({ ...llaves, cajaId })));
  if (usuarios.length > 0) {
    await tx.insert(formasPorUsuario).values(usuarios.map((usuarioId) => ({ ...llaves, usuarioId })));
  }
}

export class FormasConCertificadorDrizzle implements RepositorioFormasConCertificador {
  async listar(): Promise<FormaConCertificadorDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(formasDeVenta)
      .where(CON_CERTIFICADOR)
      .orderBy(asc(formasDeVenta.nombre));
    const alcance = await alcanceDe(filas.map((fila) => fila.id));
    return filas.map((fila) => aDto(fila, alcance(fila.id)));
  }

  async buscar(formaId: string): Promise<FormaConCertificadorDto | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(formasDeVenta)
      .where(and(eq(formasDeVenta.id, formaId), CON_CERTIFICADOR));
    return fila ? aDto(fila, (await alcanceDe([formaId]))(formaId)) : null;
  }

  async conexionDisponible(conexionId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: conexiones.id })
      .from(conexiones)
      .where(and(eq(conexiones.id, conexionId), eq(conexiones.uso, 'operacion'), eq(conexiones.estado, 'activa')))
      .for('share');
    return filas.length > 0;
  }

  async agregar(empresaId: string, datos: DatosDeFormaConCertificador): Promise<FormaConCertificadorDto> {
    const [fila] = await transaccionEnCurso()
      .insert(formasDeVenta)
      .values({ ...columnasDe(datos), empresaId, modoFel: 'certificador', plantilla: 'ticket_80' })
      .returning();
    await escribirAlcance(empresaId, fila!.id, datos);
    return aDto(fila!, datos);
  }

  async actualizar({ id }: FormaConCertificadorDto, datos: DatosDeFormaConCertificador) {
    const [fila] = await transaccionEnCurso()
      .update(formasDeVenta)
      .set(columnasDe(datos))
      .where(eq(formasDeVenta.id, id))
      .returning();
    await escribirAlcance(fila!.empresaId, id, datos);
    return aDto(fila!, datos);
  }

  async contarPedidosSinEntregar(conexionId: string): Promise<number> {
    const resultado = await transaccionEnCurso().execute<{ total: number }>(
      sql`select cuentas_por_cobrar.pedidos_sin_entregar_de_la_conexion(${conexionId}::uuid) as total`,
    );
    return Number(resultado.rows[0]?.total ?? 0);
  }

  async cambiarConexion(formaId: string, conexionId: string): Promise<void> {
    await transaccionEnCurso()
      .update(formasDeVenta)
      .set({ conexionFelId: conexionId })
      .where(eq(formasDeVenta.id, formaId));
  }

  async cambiarEstado(formaId: string, activa: boolean): Promise<void> {
    await transaccionEnCurso().update(formasDeVenta).set({ activa }).where(eq(formasDeVenta.id, formaId));
  }

  async eliminar(formaId: string): Promise<void> {
    try {
      await transaccionEnCurso().delete(formasDeVenta).where(eq(formasDeVenta.id, formaId));
    } catch (error) {
      if (esLlaveForanea(error)) throw new FormaConVentas();
      throw error;
    }
  }
}

/** Las ventas cuelgan de la forma por una llave que impide borrarla, también las que el usuario no ve. */
const esLlaveForanea = (error: unknown): boolean => {
  const { code, cause } = error as { code?: string; cause?: unknown };
  return code === '23503' || (cause !== undefined && esLlaveForanea(cause));
};
