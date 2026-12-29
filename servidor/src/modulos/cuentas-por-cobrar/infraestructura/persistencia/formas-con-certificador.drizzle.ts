import { and, asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conexiones } from '../../../facturacion-fel/infraestructura/persistencia/conexiones.tablas.js';
import type {
  FormaConCertificadorDto,
  RepositorioFormasConCertificador,
} from '../../aplicacion/puertos/puertos-de-formas-con-certificador.js';
import type { DatosDeFormaConCertificador } from '../../dominio/forma-con-certificador.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';

const CON_CERTIFICADOR = eq(formasDeVenta.modoFel, 'certificador');

type Fila = typeof formasDeVenta.$inferSelect;

/** Los checks de la tabla garantizan que una forma con certificador trae conexión, tipo y establecimiento. */
const aDto = (fila: Fila): FormaConCertificadorDto => ({
  id: fila.id,
  nombre: fila.nombre,
  activa: fila.activa,
  admiteCredito: fila.admiteCredito,
  conexionId: fila.conexionFelId!,
  tipoDte: fila.tipoDte as FormaConCertificadorDto['tipoDte'],
  localidadId: fila.localidadId!,
});

export class FormasConCertificadorDrizzle implements RepositorioFormasConCertificador {
  async listar(): Promise<FormaConCertificadorDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(formasDeVenta)
      .where(CON_CERTIFICADOR)
      .orderBy(asc(formasDeVenta.nombre));
    return filas.map(aDto);
  }

  async buscar(formaId: string): Promise<FormaConCertificadorDto | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(formasDeVenta)
      .where(and(eq(formasDeVenta.id, formaId), CON_CERTIFICADOR));
    return fila ? aDto(fila) : null;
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
    const { conexionId, ...resto } = datos;
    const [fila] = await transaccionEnCurso()
      .insert(formasDeVenta)
      .values({ ...resto, empresaId, conexionFelId: conexionId, modoFel: 'certificador', plantilla: 'ticket_80' })
      .returning();
    return aDto(fila!);
  }

  async cambiarEstado(formaId: string, activa: boolean): Promise<void> {
    await transaccionEnCurso().update(formasDeVenta).set({ activa }).where(eq(formasDeVenta.id, formaId));
  }
}
