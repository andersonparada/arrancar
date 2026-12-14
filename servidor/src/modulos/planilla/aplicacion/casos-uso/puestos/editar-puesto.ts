import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { auditarEdicion } from '../../auditar-edicion.js';
import type { PuestoConAvisos, SolicitudDePuesto, VistaDelPuesto } from '../../dto/puesto.dto.js';
import { conservarMontosDelPuesto, exigirSinMontos } from '../../proyector-de-puestos.js';
import {
  puestoConAvisos,
  puestoExistente,
  RECURSO_DE_PUESTOS,
  type DependenciasDePuestos,
} from './dependencias-de-puestos.js';

interface CambioDePuesto {
  puestoId: string;
  solicitud: SolicitudDePuesto;
  vista: VistaDelPuesto;
}

export class EditarPuesto {
  constructor(private readonly dependencias: DependenciasDePuestos) {}

  /**
   * Cambia el catálogo; **no** cambia a nadie: llevar el cambio a quienes ocupan el puesto es una acción aparte. Sin
   * conceptos escritos se dejan los que tiene. Quien no ve montos conserva los del puesto. Queda en la auditoría
   * permanente con el antes y el después (cambia lo que se paga).
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws MontosSinPermiso si llegan montos de quien no tiene `montos.ver`.
   * @throws PuestoInvalido, ConceptoNoAdmitidoEnPuesto o DepartamentoInactivo si algo no cumple las reglas.
   * @throws RecursoDuplicado si otro puesto de la empresa tiene ese nombre.
   */
  async ejecutar(operador: Operador, { puestoId, solicitud, vista }: CambioDePuesto): Promise<PuestoConAvisos> {
    exigirSinMontos(solicitud, vista);
    const { unidadDeTrabajo, repositorio, consultas, preparador, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const puesto = await puestoExistente(repositorio, puestoId);
      const antes = await consultas.obtener(puestoId);
      const pedido = vista.verMontos ? solicitud : conservarMontosDelPuesto(solicitud, antes);
      puesto.cambiarDatos(await preparador.paraEditar(operador, pedido, antes));
      await repositorio.guardar(puesto);
      const despues = await consultas.obtener(puestoId);
      await auditarEdicion(auditoria, { recurso: RECURSO_DE_PUESTOS, antes, despues });
      return puestoConAvisos(this.dependencias, operador, { puestoId, vista });
    });
  }
}
