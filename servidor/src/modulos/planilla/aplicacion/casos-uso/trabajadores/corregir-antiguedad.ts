import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { TrabajadorInvalido } from '../../../dominio/errores-de-trabajador.js';
import type { RelacionLaboral } from '../../../dominio/relacion-laboral.js';
import type { FichaDeTrabajador, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import {
  fichaDe,
  RECURSO_DE_TRABAJADORES,
  trabajadorExistente,
  type DependenciasDeTrabajadores,
} from './dependencias-de-trabajadores.js';

const LARGO_MINIMO_DEL_MOTIVO = 10;

interface Correccion {
  trabajadorId: string;
  relacionId: string;
  antiguedadDesde: string;
  motivo: string;
  vista: VistaDelTrabajador;
}

/** La relación de la persona. @throws RecursoNoEncontrado si no existe, no es de la persona o no se ve. */
export async function relacionDeLaPersona(
  dependencias: Pick<DependenciasDeTrabajadores, 'relaciones' | 'trabajadores'>,
  { trabajadorId, relacionId }: { trabajadorId: string; relacionId: string },
): Promise<RelacionLaboral> {
  await trabajadorExistente(dependencias.trabajadores, trabajadorId);
  const relacion = await dependencias.relaciones.buscar(Identificador.desde(relacionId));
  if (!relacion || relacion.instantanea().trabajadorId !== trabajadorId) {
    throw new RecursoNoEncontrado('La relación laboral');
  }
  return relacion;
}

export class CorregirAntiguedad {
  constructor(private readonly dependencias: DependenciasDeTrabajadores) {}

  /**
   * Cambia desde cuándo corre la antigüedad de una relación (la propuesta de §23.7.4 se corrige con motivo). Queda en la
   * auditoría con la relación como estaba y el motivo.
   * @throws RecursoNoEncontrado si la relación no es de la persona o no se ve.
   * @throws TrabajadorInvalido si falta el motivo o la fecha es posterior al inicio de la relación.
   */
  ejecutar(operador: Operador, correccion: Correccion): Promise<FichaDeTrabajador> {
    const { trabajadorId, relacionId, antiguedadDesde, vista } = correccion;
    const motivo = correccion.motivo.trim();
    if (motivo.length < LARGO_MINIMO_DEL_MOTIVO) {
      throw new TrabajadorInvalido('Diga el motivo de corregir la antigüedad (de 10 letras en adelante).');
    }
    const { unidadDeTrabajo, relaciones, consultas, auditoria, bloquearPersonas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // La relación se escribe entera: se lee después del candado para no deshacer lo que otro cambió a la vez.
      await bloquearPersonas([trabajadorId]);
      const relacion = await relacionDeLaPersona(this.dependencias, { trabajadorId, relacionId });
      const anterior = (await consultas.relacionesDe(trabajadorId)).find(({ id }) => id === relacionId);
      relacion.corregirAntiguedad(antiguedadDesde);
      await relaciones.guardar(relacion);
      await auditoria.registrar({
        recurso: RECURSO_DE_TRABAJADORES,
        registroId: trabajadorId,
        accion: 'corregir',
        anterior,
        motivo,
      });
      return fichaDe(this.dependencias, operador, { trabajadorId, vista });
    });
  }
}
