import {
  abrirDocumentoAdjunto,
  type DocumentoAdjuntoAbierto,
} from '../../../../core/compartido/aplicacion/documento-adjunto.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CierresSinFactura } from '../../puertos/puertos-de-cierres.js';
import { CasoDeUsoConFuncion, segunLaOperacion, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import { RECURSO_DE_CIERRES } from './cerrar-sin-factura.js';

export class AbrirConstanciaDelCierre extends CasoDeUsoConFuncion<string, DocumentoAdjuntoAbierto> {
  readonly requisito = segunLaOperacion('Leer la constancia de un cierre no exige ninguna función');

  constructor(
    private readonly dependencias: {
      guardia: GuardiaDeFunciones;
      cierres: CierresSinFactura;
      documentos: DocumentosProtegidos;
    },
  ) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado */
  protected async correr(_operador: Operador, ventaId: string): Promise<DocumentoAdjuntoAbierto> {
    const { cierres, documentos } = this.dependencias;
    const archivoId = await cierres.constanciaDe(ventaId);
    if (!archivoId) throw new RecursoNoEncontrado('La constancia');
    return abrirDocumentoAdjunto(documentos, {
      ...{ archivoId, recurso: RECURSO_DE_CIERRES },
      ...{ nombre: 'constancia-del-cierre', descripcion: 'La constancia' },
    });
  }
}
