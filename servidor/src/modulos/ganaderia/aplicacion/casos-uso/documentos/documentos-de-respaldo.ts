import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { exigirDocumentoValido, type DuenoDeDocumento } from '../../../dominio/documento-de-respaldo.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import type { DocumentoDeRespaldoDto, SolicitudDeDocumentoDeRespaldo } from '../../dto/documento-de-respaldo.dto.js';
import type { DocumentosDeRespaldo } from '../../puertos/consultas-de-salidas.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';

/** Lo que usan los casos de uso de los documentos de respaldo. */
export interface DependenciasDeDocumentos {
  unidadDeTrabajo: UnidadDeTrabajo;
  documentos: DocumentosDeRespaldo;
  auditoria: Auditoria;
  reloj: Reloj;
  /** Los archivos de los documentos: siempre del recurso `ganaderia.documentos`. */
  archivos: DocumentosProtegidos;
}

/** Dueño de los archivos y recurso de la auditoría de los documentos de respaldo. */
export const RECURSO_DE_DOCUMENTOS = 'ganaderia.documentos';

export class ListarDocumentosDeRespaldo {
  constructor(private readonly dependencias: DependenciasDeDocumentos) {}

  /** @throws RecursoNoEncontrado si el dueño no existe o es de una finca que el operador no ve. */
  ejecutar(operador: Operador, dueno: DuenoDeDocumento): Promise<DocumentoDeRespaldoDto[]> {
    const { unidadDeTrabajo, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirDueno(documentos, dueno);
      return documentos.delDueno(dueno);
    });
  }
}

export class AgregarDocumentoDeRespaldo {
  constructor(private readonly dependencias: DependenciasDeDocumentos) {}

  /**
   * Agrega un documento de respaldo (acta, denuncia, guía…) al dueño. El archivo se sube después, por su ruta.
   * @throws RecursoNoEncontrado si el dueño no existe o no se ve.
   * @throws DocumentoDeRespaldoInvalido si el número o el emisor no sirven; FechaFutura si la fecha es posterior a hoy.
   */
  ejecutar(
    operador: Operador,
    datos: { dueno: DuenoDeDocumento; solicitud: SolicitudDeDocumentoDeRespaldo },
  ): Promise<DocumentoDeRespaldoDto> {
    const { unidadDeTrabajo, documentos, reloj } = this.dependencias;
    const { dueno, solicitud } = datos;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirDocumentoValido(solicitud);
      exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha del documento');
      await exigirDueno(documentos, dueno);
      return documentos.agregar(dueno, solicitud);
    });
  }
}

export class QuitarDocumentoDeRespaldo {
  constructor(private readonly dependencias: DependenciasDeDocumentos) {}

  /**
   * Quita un documento de respaldo del dueño; queda en la auditoría como `quitar` (recurso permanente: quitar un acta o
   * una denuncia destruye el soporte de la deducción), con el documento como estaba; su archivo, si lo tiene, se borra.
   * @throws RecursoNoEncontrado si el documento no existe, no se ve o no es de ese dueño.
   */
  ejecutar(operador: Operador, datos: { dueno: DuenoDeDocumento; documentoId: string }): Promise<void> {
    const { unidadDeTrabajo, documentos, auditoria, archivos } = this.dependencias;
    const { dueno, documentoId } = datos;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const encontrado = await documentos.buscar(documentoId);
      if (!encontrado || encontrado.dueno.tipo !== dueno.tipo || encontrado.dueno.id !== dueno.id)
        throw new RecursoNoEncontrado('El documento');
      await documentos.quitar(documentoId);
      const { archivoId } = encontrado.documento;
      if (archivoId) await archivos.eliminar(archivoId, RECURSO_DE_DOCUMENTOS);
      await auditoria.registrar({
        recurso: RECURSO_DE_DOCUMENTOS,
        registroId: documentoId,
        accion: 'quitar',
        anterior: { ...encontrado.documento, dueno },
      });
    });
  }
}

async function exigirDueno(documentos: DocumentosDeRespaldo, dueno: DuenoDeDocumento): Promise<void> {
  if (!(await documentos.existeElDueno(dueno))) throw new RecursoNoEncontrado('El registro de los documentos');
}
