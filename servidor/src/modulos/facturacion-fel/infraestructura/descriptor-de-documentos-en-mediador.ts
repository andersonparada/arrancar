import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { DescriptorDeDocumentos } from '../aplicacion/puertos/descriptor-de-documentos.js';

export class DescriptorDeDocumentosEnMediador implements DescriptorDeDocumentos {
  async describir(operador: Operador, recurso: string, documentoIds: string[]) {
    const pregunta = { recurso, documentoIds };
    const [una] = await mediador.preguntarATodos(operador, 'facturacion-fel.describir_documentos', pregunta);
    return una?.respuesta ?? null;
  }
}
