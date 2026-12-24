import { sql } from 'drizzle-orm';
import type { Transaccion } from '../../../base-datos/conexion.js';
import { auditoria } from '../../../compartido/infraestructura/persistencia/auditoria.tablas.js';
import { RECURSO_DE_DUENOS } from '../../aplicacion/casos-uso/duenos/dependencias-de-duenos.js';
import type { NuevoDueno } from '../../aplicacion/puertos/duenos-de-empresas.js';
import { duenosDeEmpresas } from './duenos.tablas.js';

/**
 * El alta trabaja sin empresa en la transacción: la fija mientras nombra, para que la auditoría quede en la empresa.
 */
export class NombramientoEnElAlta {
  constructor(private readonly tx: Transaccion) {}

  async nombrar(dueno: NuevoDueno): Promise<void> {
    const fijarEmpresa = (id: string) => this.tx.execute(sql`select set_config('app.empresa_id', ${id}, true)`);
    await fijarEmpresa(dueno.empresaId);
    const [fila] = await this.tx.insert(duenosDeEmpresas).values(dueno).returning({ id: duenosDeEmpresas.id });
    const { empresaId, usuarioId, motivo } = dueno;
    await this.tx.insert(auditoria).values({
      recurso: RECURSO_DE_DUENOS,
      registroId: fila!.id,
      accion: 'crear',
      anterior: { empresaId, usuarioId, motivo },
      motivo,
    });
    await fijarEmpresa('');
  }
}
