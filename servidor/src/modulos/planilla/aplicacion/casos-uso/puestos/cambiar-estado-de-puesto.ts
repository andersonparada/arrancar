import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PuestoDto, VistaDelPuesto } from '../../dto/puesto.dto.js';
import { proyectarMontosDelPuesto } from '../../proyector-de-puestos.js';
import { puestoExistente, RECURSO_DE_PUESTOS, type DependenciasDePuestos } from './dependencias-de-puestos.js';

interface CambioDeEstado {
  puestoId: string;
  vista: VistaDelPuesto;
}

type Dependencias = Pick<DependenciasDePuestos, 'unidadDeTrabajo' | 'repositorio' | 'consultas' | 'auditoria'>;

/** Inactiva o reactiva un puesto y lo deja en la auditoría con cómo estaba; si ya estaba así, no hay nada que auditar. */
async function cambiarEstado(
  { unidadDeTrabajo, repositorio, consultas, auditoria }: Dependencias,
  operador: Operador,
  { puestoId, vista, activo }: CambioDeEstado & { activo: boolean },
): Promise<PuestoDto> {
  return unidadDeTrabajo.ejecutar(operador, async () => {
    const puesto = await puestoExistente(repositorio, puestoId);
    const antes = await consultas.obtener(puestoId);
    if (activo) puesto.reactivar();
    else puesto.inactivar();
    await repositorio.guardar(puesto);
    await auditarCambioDeEstado(auditoria, {
      recurso: RECURSO_DE_PUESTOS,
      registroId: puestoId,
      anterior: antes,
      activoAntes: antes.activo,
      activoDespues: activo,
    });
    return proyectarMontosDelPuesto(await consultas.obtener(puestoId), vista);
  });
}

export class InactivarPuesto {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * Un puesto inactivo no se ofrece para condiciones nuevas; las que ya lo usan siguen.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   */
  ejecutar(operador: Operador, cambio: CambioDeEstado): Promise<PuestoDto> {
    return cambiarEstado(this.dependencias, operador, { ...cambio, activo: false });
  }
}

export class ReactivarPuesto {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, cambio: CambioDeEstado): Promise<PuestoDto> {
    return cambiarEstado(this.dependencias, operador, { ...cambio, activo: true });
  }
}
