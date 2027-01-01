import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { LoteNoSePuedeCorregir } from '../../../dominio/errores-de-correccion.js';
import type { PosibilidadDeCorregirDto } from '../../dto/correccion.dto.js';
import type { LoteCorregible } from '../../puertos/repositorio-de-correcciones.js';
import type { DependenciasDeCorrecciones } from './dependencias-de-correcciones.js';
import { RevisorDeCorrecciones } from './revisar-correccion.js';

const SIN_NUMERO_DE_LOTE =
  'No se puede saber si lo que se vendió salió de este lote, porque lo que dio no lleva número de lote: se toma como ' +
  'usado y la corrección la aprueba otra persona.';

/** Lo que conviene saber antes de llenar «Corregir el peso»: si hoy no se puede, se dice de una vez. */
export class PosibilidadDeCorregir {
  private readonly revisor: RevisorDeCorrecciones;

  constructor(private readonly dependencias: DependenciasDeCorrecciones) {
    this.revisor = new RevisorDeCorrecciones(dependencias);
  }

  /** @throws RecursoNoEncontrado */
  ejecutar(operador: Operador, ordenId: string): Promise<PosibilidadDeCorregirDto> {
    const { unidadDeTrabajo, correcciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const lote = await correcciones.lote(ordenId);
      if (!lote) throw new RecursoNoEncontrado('El lote');
      const impedimento = await this.impedimentoDe(operador, lote);
      return { impedimento, nota: impedimento === null && lote.usadoSinSaberlo ? SIN_NUMERO_DE_LOTE : null };
    });
  }

  private async impedimentoDe(operador: Operador, lote: LoteCorregible): Promise<string | null> {
    try {
      await this.revisor.fechaDeAplicacion(operador, lote);
      return null;
    } catch (error) {
      if (error instanceof LoteNoSePuedeCorregir) return error.message;
      throw error;
    }
  }
}
