import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { nombreDelPdf } from '../../../dominio/texto-de-la-orden.js';
import type { GeneradorDePdfDeOrden } from '../../puertos/envio.js';
import { papelDe, type DependenciasDelPapel, type PedidoDePapel } from './papel-de-la-orden.js';

export class GenerarPdfDeOrden {
  constructor(private readonly dependencias: DependenciasDelPapel & { generador: GeneradorDePdfDeOrden }) {}

  /** @throws RecursoNoEncontrado. */
  async ejecutar(operador: Operador, pedido: PedidoDePapel): Promise<{ nombre: string; contenido: Buffer }> {
    const papel = await this.dependencias.unidadDeTrabajo.consultar(operador, () =>
      papelDe(this.dependencias, operador, pedido),
    );
    return { nombre: nombreDelPdf(papel.orden), contenido: await this.dependencias.generador.generar(papel) };
  }
}
