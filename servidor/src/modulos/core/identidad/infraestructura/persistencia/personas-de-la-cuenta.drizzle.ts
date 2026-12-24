import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { duenosDeEmpresas } from '../../../autorizacion/infraestructura/persistencia/duenos.tablas.js';
import { usuarioRoles } from '../../../autorizacion/infraestructura/persistencia/permisos-de-usuario.tablas.js';
import { roles } from '../../../autorizacion/infraestructura/persistencia/roles.tablas.js';
import type { UnidadDeTrabajo } from '../../../compartido/aplicacion/unidad-de-trabajo.js';
import { transaccionEnCurso } from '../../../compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { cuentas } from '../../../cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../../cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { PersonasDeLaCuentaDto } from '../../aplicacion/dto/aviso.dto.js';
import type { PersonasDeLaCuenta } from '../../aplicacion/puertos/avisos-de-la-cuenta.js';
import { nombreCompleto } from './consultas-usuarios.drizzle.js';
import { usuarios } from './usuarios.tablas.js';

const persona = sql<string>`${nombreCompleto} || ' (' || ${usuarios.usuario} || ')'`;

export class PersonasDeLaCuentaDrizzle implements PersonasDeLaCuenta {
  constructor(private readonly unidadDeTrabajo: UnidadDeTrabajo) {}

  async de(operador: { cuentaId: string; empresaId: string; usuarioId: string }): Promise<PersonasDeLaCuentaDto> {
    const { cuentaId } = operador;
    const [propietario] = await transaccionEnCurso()
      .select({ nombre: persona })
      .from(cuentas)
      .innerJoin(usuarios, eq(usuarios.id, cuentas.propietarioDelAltaId))
      .where(eq(cuentas.id, cuentaId));
    const conAcceso = await transaccionEnCurso()
      .selectDistinct({ nombre: persona })
      .from(usuarioRoles)
      .innerJoin(roles, eq(roles.id, usuarioRoles.rolId))
      .innerJoin(usuarios, eq(usuarios.id, usuarioRoles.usuarioId))
      .where(and(eq(usuarioRoles.cuentaId, cuentaId), eq(roles.accesoTotal, true)));
    return {
      propietarioDelAlta: propietario?.nombre ?? null,
      conAccesoTotal: conAcceso.map((fila) => fila.nombre).sort(),
      duenos: await this.duenos(operador),
    };
  }

  /** La base solo muestra los dueños de la empresa activa: se recorre cada empresa de la cuenta. */
  private async duenos(operador: { cuentaId: string; empresaId: string; usuarioId: string }) {
    const deLaCuenta = await transaccionEnCurso()
      .select({ id: empresas.id, nombre: empresas.nombre })
      .from(empresas)
      .where(eq(empresas.cuentaId, operador.cuentaId))
      .orderBy(asc(empresas.nombre));
    const duenos: PersonasDeLaCuentaDto['duenos'] = [];
    for (const empresa of deLaCuenta) {
      const contexto = { ...operador, empresaId: empresa.id };
      const nombres = await this.unidadDeTrabajo.ejecutarEnOtraCuenta(contexto, () => duenosVigentes(empresa.id));
      duenos.push(...nombres.map((nombre) => ({ empresa: empresa.nombre, nombre })));
    }
    return duenos;
  }
}

async function duenosVigentes(empresaId: string): Promise<string[]> {
  const filas = await transaccionEnCurso()
    .select({ nombre: persona })
    .from(duenosDeEmpresas)
    .innerJoin(usuarios, eq(usuarios.id, duenosDeEmpresas.usuarioId))
    .where(and(eq(duenosDeEmpresas.empresaId, empresaId), isNull(duenosDeEmpresas.retiradoEn)));
  return filas.map((fila) => fila.nombre);
}
