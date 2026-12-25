import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PapelesDelContrato } from '../../../dominio/relacion-laboral.js';
import type { FichaDeTrabajador, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import { relacionDeLaPersona } from './corregir-antiguedad.js';
import { fichaDe, type DependenciasDeTrabajadores } from './dependencias-de-trabajadores.js';

interface Registro {
  trabajadorId: string;
  relacionId: string;
  papeles: PapelesDelContrato;
  vista: VistaDelTrabajador;
}

export class RegistrarPapelesDelContrato {
  constructor(private readonly dependencias: DependenciasDeTrabajadores) {}

  /**
   * Anota cuándo se envió el contrato escrito a la DGT (CT art. 28) o cuándo se entregó la constancia del contrato verbal
   * (art. 27). No cambia dinero ni vigencias: no pide motivo ni deja auditoría.
   * @throws RecursoNoEncontrado si la relación no es de la persona o no se ve.
   * @throws TrabajadorInvalido si el dato no va con el tipo de contrato.
   */
  ejecutar(operador: Operador, { trabajadorId, relacionId, papeles, vista }: Registro): Promise<FichaDeTrabajador> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      await this.dependencias.bloquearPersonas([trabajadorId]);
      const relacion = await relacionDeLaPersona(this.dependencias, { trabajadorId, relacionId });
      relacion.registrarPapeles(papeles);
      await this.dependencias.relaciones.guardar(relacion);
      return fichaDe(this.dependencias, operador, { trabajadorId, vista });
    });
  }
}
