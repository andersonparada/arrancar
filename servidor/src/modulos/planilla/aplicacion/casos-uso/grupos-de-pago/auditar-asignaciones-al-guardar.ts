import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { GrupoDePago } from '../../../dominio/grupo-de-pago.js';
import type { UsuarioConAcceso } from '../../puertos/asignaciones-de-grupos.js';
import type { DependenciasDeGruposDePago } from './dependencias-de-grupos-de-pago.js';

interface AlGuardar {
  operador: Operador;
  grupoDePago: GrupoDePago;
  /** Los usuarios con acceso antes de guardar. */
  antes: UsuarioConAcceso[];
}

/**
 * Los accesos que aparecieron al guardar el grupo (el creador, que lo asigna un disparador de la base de datos) quedan
 * en la auditoría como `asignar`, con `aSiMismo` si el operador se lo dio a sí mismo.
 */
export async function auditarAsignacionesAlGuardar(
  { accesos, auditoria }: Pick<DependenciasDeGruposDePago, 'accesos' | 'auditoria'>,
  { operador, grupoDePago, antes }: AlGuardar,
): Promise<void> {
  const { codigo, nombre } = grupoDePago.instantanea();
  const grupoDePagoId = grupoDePago.id.valor;
  const nuevos = (await accesos.usuariosConAcceso(grupoDePagoId)).filter(
    ({ usuarioId }) => !antes.some((previo) => previo.usuarioId === usuarioId),
  );
  for (const nuevo of nuevos) {
    await auditoria.registrar({
      recurso: 'planilla.accesos-a-grupos-de-pago',
      registroId: grupoDePagoId,
      accion: 'asignar',
      anterior: { ...nuevo, grupoDePagoId, codigo, nombre, aSiMismo: nuevo.usuarioId === operador.usuarioId },
    });
  }
}
