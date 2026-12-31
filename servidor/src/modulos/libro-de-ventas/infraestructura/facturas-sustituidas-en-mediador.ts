import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { FacturasSustituidas } from '../aplicacion/puertos/puertos-de-la-bandeja.js';

export class FacturasSustituidasEnMediador implements FacturasSustituidas {
  async entre(operador: Operador, autorizaciones: string[]): Promise<ReadonlyMap<string, string>> {
    if (autorizaciones.length === 0) return new Map();
    const respuestas = await mediador.preguntarATodosLosInstalados(operador, 'facturacion-fel.sustituidas', {
      autorizaciones,
    });
    const todas = respuestas.flatMap(({ respuesta }) => respuesta);
    return new Map(todas.map(({ autorizacion, sustituta }) => [autorizacion, sustituta]));
  }
}
