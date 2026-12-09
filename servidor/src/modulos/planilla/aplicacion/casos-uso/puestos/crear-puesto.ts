import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Puesto } from '../../../dominio/puesto.js';
import type { PuestoConAvisos, SolicitudDePuesto, VistaDelPuesto } from '../../dto/puesto.dto.js';
import { exigirSinMontos } from '../../proyector-de-puestos.js';
import { puestoConAvisos, type DependenciasDePuestos } from './dependencias-de-puestos.js';

export class CrearPuesto {
  constructor(private readonly dependencias: DependenciasDePuestos) {}

  /**
   * Crea el puesto. Sin conceptos escritos se proponen los de oficio de su tipo de pago.
   * @throws MontosSinPermiso si llegan montos de quien no tiene `montos.ver`.
   * @throws PuestoInvalido si un dato no cumple las reglas del dominio.
   * @throws ConceptoNoAdmitidoEnPuesto si un concepto es un descuento, el ISR, de especie, de sistema o está inactivo.
   * @throws RecursoNoEncontrado si el departamento no existe o el operador no lo ve.
   * @throws DepartamentoInactivo si el departamento está inactivo.
   * @throws RecursoDuplicado si la empresa ya tiene un puesto con ese nombre.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDePuesto, vista: VistaDelPuesto): Promise<PuestoConAvisos> {
    exigirSinMontos(solicitud, vista);
    const { unidadDeTrabajo, repositorio, preparador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const datos = await preparador.paraCrear(operador, solicitud);
      const puesto = Puesto.crear(Identificador.desde(operador.empresaId), datos);
      await repositorio.agregar(puesto);
      return puestoConAvisos(this.dependencias, operador, { puestoId: puesto.id.valor, vista });
    });
  }
}
