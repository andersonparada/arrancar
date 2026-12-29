import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DibujosDeParcelaDto } from '../../dto/dibujo.dto.js';
import { parcelaExistente, type DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';
import { dibujosDeParcela } from './dibujos-de-parcela.js';

export class ListarDibujos {
  constructor(private readonly dependencias: DependenciasDeParcelas) {}

  /** @throws RecursoNoEncontrado si la parcela no existe o el operador no la ve. */
  ejecutar(operador: Operador, parcelaId: string): Promise<DibujosDeParcelaDto> {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await parcelaExistente(repositorio, parcelaId);
      return dibujosDeParcela(this.dependencias, operador, parcelaId);
    });
  }
}
