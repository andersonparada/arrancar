import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SeccionDeProteccionDto } from '../../dto/proteccion-de-maternidad.dto.js';
import { trabajadorExistente } from '../trabajadores/dependencias-de-trabajadores.js';
import { proteccionADto, RECURSO_DE_PROTECCION, type DependenciasDeProteccion } from './dependencias-de-proteccion.js';

export class ObtenerSeccionDeProteccion {
  constructor(private readonly dependencias: DependenciasDeProteccion) {}

  /**
   * Las protecciones de la persona (la pestaña «Embarazo y lactancia» de la ficha). Cada vez que se abre deja una entrada
   * `ver` por cada registro mostrado en la auditoría permanente: es un dato de salud. El registro es el de la protección,
   * nunca el de la persona.
   * @throws RecursoNoEncontrado si la persona no existe o el usuario no la ve.
   */
  ejecutar(operador: Operador, trabajadorId: string): Promise<SeccionDeProteccionDto> {
    const { unidadDeTrabajo, trabajadores, protecciones, auditoria, reloj, politica } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await trabajadorExistente(trabajadores, trabajadorId);
      const registros = (await protecciones.deLaPersona(trabajadorId)).map(proteccionADto);
      for (const registro of registros) {
        await auditoria.registrar({
          recurso: RECURSO_DE_PROTECCION,
          registroId: registro.id,
          accion: 'ver',
          anterior: null,
        });
      }
      const mesesDeLactanciaPropuestos = await politica.mesesDeLactancia(operador, await reloj.hoy(operador));
      return { protecciones: registros, mesesDeLactanciaPropuestos };
    });
  }
}
