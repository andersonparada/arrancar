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
   * La que otra persona le puso, también la inicial, hasta que la cambie él (§24.10-Z.2). La marca de «debe cambiarla»
   * cubre además a quien no tiene registro del cambio.
   */
  async usaContrasenaPuestaPorOtro(usuarioId: string): Promise<boolean> {
    const [usuario] = await transaccionEnCurso()
      .select({ pendiente: usuarios.debeCambiarContrasena })
      .from(usuarios)
      .where(eq(usuarios.id, usuarioId));
    return !!usuario?.pendiente || (await this.contrasenas.origenDe(usuarioId)) === 'puesta_por_otro';
  }

  async perdidasDeAccesoEnLosUltimosDias({ dias, ...consulta }: ConsultaDeAccesosPerdidos): Promise<PerdidaDeAcceso[]> {
    const empresa = await transaccionEnCurso().execute(sql`select ${deLaTransaccion.empresa()} as id`);
    const empresaId = empresa.rows[0]!.id as string;
    return perdidasDeAutorizacion(await fotoDeAccesos(dias), { ...consulta, empresaId });
  }
}
