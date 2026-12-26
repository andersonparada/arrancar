import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { empresaUsuarios } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { OrigenesDeContrasena } from '../../../core/identidad/aplicacion/puertos/origen-de-las-contrasenas.js';
import { OrigenesDeContrasenaDrizzle } from '../../../core/identidad/infraestructura/persistencia/origen-de-las-contrasenas.drizzle.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type {
  ConsultaDeAccesosPerdidos,
  ConsultasDeAutorizantes,
} from '../../aplicacion/puertos/puertos-de-autorizaciones.js';
import { perdidasDeAutorizacion, type PerdidaDeAcceso } from '../../dominio/perdidas-de-autorizacion.js';
import { fotoDeAccesos } from './foto-de-accesos.consulta.js';

/** Quién puede autorizar y quién dejó de poder hace poco (según la auditoría, VU-P8). */
export class ConsultasDeAutorizantesDrizzle implements ConsultasDeAutorizantes {
  constructor(private readonly contrasenas: OrigenesDeContrasena = new OrigenesDeContrasenaDrizzle()) {}

  async usuariosActivosDeLaEmpresa(): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ id: usuarios.id })
      .from(empresaUsuarios)
      .innerJoin(usuarios, eq(usuarios.id, empresaUsuarios.usuarioId))
      .where(
        and(
          eq(empresaUsuarios.empresaId, deLaTransaccion.empresa()),
          eq(usuarios.activo, true),
          eq(usuarios.esSuperacceso, false),
        ),
      );
    return filas.map((fila) => fila.id);
  }

  async nombresDe(usuarioIds: readonly string[]): Promise<{ id: string; nombre: string }[]> {
    return transaccionEnCurso()
      .select({ id: usuarios.id, nombre: sql<string>`trim(${usuarios.nombres} || ' ' || ${usuarios.apellidos})` })
      .from(usuarios)
      .where(inArray(usuarios.id, [...usuarioIds]))
      .orderBy(asc(usuarios.nombres), asc(usuarios.apellidos));
  }

  /**
   * La contraseña inicial no bloquea (punto 13 del 2026-12-22: se cerraría la salida que ofrece el mensaje; el reporte
   * la señala); la que otra persona le puso después, sí, hasta que la cambie él (§24.10-Z.2).
   */
  async usaContrasenaPuestaPorOtro(usuarioId: string): Promise<boolean> {
    return (await this.contrasenas.origenDe(usuarioId)) === 'puesta_por_otro';
  }

  async perdidasDeAccesoEnLosUltimosDias({ dias, ...consulta }: ConsultaDeAccesosPerdidos): Promise<PerdidaDeAcceso[]> {
    const empresa = await transaccionEnCurso().execute(sql`select ${deLaTransaccion.empresa()} as id`);
    const empresaId = empresa.rows[0]!.id as string;
    return perdidasDeAutorizacion(await fotoDeAccesos(dias), { ...consulta, empresaId });
  }
}
