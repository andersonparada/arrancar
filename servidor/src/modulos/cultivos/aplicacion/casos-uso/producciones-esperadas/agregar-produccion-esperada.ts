import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeProduccionEsperada } from '../../../dominio/produccion-esperada.js';
import type { ProduccionEsperadaDto } from '../../dto/produccion-esperada.dto.js';
import type { GuardarProduccionesEsperadas } from './guardar-producciones-esperadas.js';
import type { ListarProduccionesEsperadas } from './listar-producciones-esperadas.js';

const sinNombres = ({ articuloId, cantidad }: DatosDeProduccionEsperada): DatosDeProduccionEsperada => ({
  articuloId,
  cantidad,
});

/**
 * Suma (o corrige) la producción esperada de un coproducto entre las que el ciclo ya tiene: una fila del Excel. Usa las
 * mismas reglas que guardar la lista completa.
 */
export class AgregarProduccionEsperada {
  constructor(
    private readonly guardar: GuardarProduccionesEsperadas,
    private readonly listar: ListarProduccionesEsperadas,
  ) {}

  /** @throws las mismas que `GuardarProduccionesEsperadas`. */
  async ejecutar(
    operador: Operador,
    entrada: { cicloId: string; produccion: DatosDeProduccionEsperada },
  ): Promise<ProduccionEsperadaDto[]> {
    const { cicloId, produccion } = entrada;
    const existentes = await this.listar.ejecutar(operador, cicloId);
    const otras = existentes.filter((existente) => existente.articuloId !== produccion.articuloId);
    return this.guardar.ejecutar(operador, {
      cicloId,
      solicitud: { producciones: [...otras.map(sinNombres), sinNombres(produccion)] },
    });
  }
}
