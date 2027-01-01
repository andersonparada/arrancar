import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoAbierto } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { DictamenNoEsPdf } from '../../../dominio/errores-de-merma.js';
import { RECURSO_DE_MERMAS, type DependenciasDeMermas } from './dependencias-de-mermas.js';

export class SubirDictamen {
  constructor(private readonly dependencias: DependenciasDeMermas) {}

  /**
   * Sube el PDF del dictamen sin ligarlo todavía; lo liga quien registra el porcentaje.
   * @throws DictamenNoEsPdf, o un error de PDF (400) o de la fila de revisión (429).
   */
  async ejecutar(operador: Operador, archivo: { contenido: Buffer; nombre: string | null }) {
    const { unidadDeTrabajo, documentos } = this.dependencias;
    const revisado = await documentos.revisar(operador, archivo.contenido, archivo.nombre);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const guardado = await documentos.guardarRevisado(operador, revisado, { recursoDueno: RECURSO_DE_MERMAS });
      if (guardado.tipoMime !== 'application/pdf') throw new DictamenNoEsPdf();
      return { archivoId: guardado.id };
    });
  }
}

export class AbrirDictamen {
  constructor(private readonly dependencias: DependenciasDeMermas) {}

  /** @throws RecursoNoEncontrado si el porcentaje no existe o es de control. */
  ejecutar(operador: Operador, margenId: string): Promise<DocumentoAbierto> {
    const { unidadDeTrabajo, consultasDeMargenes, documentos, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { archivoId } = await consultasDeMargenes.obtener(margenId, await reloj.hoy(operador));
      if (!archivoId) throw new RecursoNoEncontrado('El dictamen');
      return documentos.abrir(archivoId, RECURSO_DE_MERMAS);
    });
  }
}
