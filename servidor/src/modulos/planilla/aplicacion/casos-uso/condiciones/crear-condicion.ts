import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import { RelacionEnOtroEstado } from '../../../dominio/errores-de-trabajador.js';
import type { FichaDeTrabajador, SolicitudDeCondicion, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import {
  fichaDe,
  RECURSO_DE_CONDICIONES,
  trabajadorExistente,
  type DependenciasDeTrabajadores,
} from '../trabajadores/dependencias-de-trabajadores.js';
import { agregarCondicion } from './agregar-condicion.js';

interface NuevaCondicion {
  trabajadorId: string;
  solicitud: SolicitudDeCondicion;
  vista: VistaDelTrabajador;
}

export class CrearCondicion {
  constructor(private readonly dependencias: DependenciasDeTrabajadores) {}

  /**
   * Cierra la condición vigente el día anterior y crea la nueva desde la fecha pedida, copiando el puesto (§21.2). Queda
   * en la auditoría permanente con la condición de antes y la de después.
   * @throws MontosSinPermiso si el usuario no tiene `montos.ver`: ajustar la condición cambia lo que cobra la persona.
   * @throws RelacionEnOtroEstado si la persona no tiene una relación vigente.
   * @throws CondicionConTraslape si la fecha no es posterior a la de la condición vigente.
   * @throws PuestoInactivo, RecursoNoEncontrado, TrabajadorInvalido o ConceptoDeSistema si algo no se admite.
   */
  ejecutar(operador: Operador, { trabajadorId, solicitud, vista }: NuevaCondicion): Promise<FichaDeTrabajador> {
    if (!vista.verMontos) throw new MontosSinPermiso();
    const dependencias = this.dependencias;
    return dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const trabajador = await trabajadorExistente(dependencias.trabajadores, trabajadorId);
      const relacion = await dependencias.relaciones.vigenteDe(trabajadorId);
      if (!relacion) throw new RelacionEnOtroEstado('La persona no tiene una relación laboral vigente.');
      const tercero = await dependencias.terceros.obtener(trabajador.instantanea().terceroId);
      const datos = await dependencias.preparador.preparar(solicitud, { ...vista, tieneNit: tercero.tieneNit });
      const antes = await dependencias.consultas.condicionesDe(trabajadorId);
      const condicion = await agregarCondicion(dependencias, { operador, trabajador, relacion, datos });
      const despues = await dependencias.consultas.condicion(condicion.id.valor);
      await dependencias.auditoria.registrar({
        recurso: RECURSO_DE_CONDICIONES,
        registroId: condicion.id.valor,
        accion: 'crear',
        anterior: { antes: antes[0] ?? null, despues },
      });
      const ficha = await fichaDe(dependencias, operador, { trabajadorId, vista });
      return { ...ficha, avisosDeCondicion: await dependencias.avisosDeCondicion.de(operador, datos, vista) };
    });
  }
}
