import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Caja } from '../../../dominio/caja.js';
import type { DependenciasDeCajas } from './dependencias-de-cajas.js';

interface AlGuardar {
  operador: Operador;
  caja: Caja;
}

/**
 * El acceso que apareció al crear la caja (el del creador, que lo asigna un disparador de la base de datos) queda en la
 * auditoría como `asignar`, con `aSiMismo` porque el operador se lo dio a sí mismo.
 */
export async function auditarAsignacionDelCreador(
  { accesos, auditoria }: Pick<DependenciasDeCajas, 'accesos' | 'auditoria'>,
  { operador, caja }: AlGuardar,
): Promise<void> {
  const { nombre } = caja.instantanea();
  const cajaId = caja.id.valor;
  for (const asignado of await accesos.usuariosConAcceso(cajaId)) {
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.accesos-a-cajas',
      registroId: cajaId,
      accion: 'asignar',
      anterior: { ...asignado, cajaId, nombre, aSiMismo: asignado.usuarioId === operador.usuarioId },
    });
  }
}
