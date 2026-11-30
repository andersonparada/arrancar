import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DestinoDeDocumento } from '../../../dominio/destinos-de-documento.js';
import {
  exigirAbierta,
  exigirQueAclare,
  exigirQueSeAclareEnSuSitio,
  textoDeDisputaValido,
} from '../../../dominio/disputa-de-anulacion.js';
import { DocumentoNuevoNoAclara } from '../../../dominio/errores-de-disputa.js';
import { DisputaCerrada } from '../../../dominio/eventos-de-disputa.js';
import { esNota } from '../../../dominio/tipos-de-documento.js';
import type {
  DocumentoGuardado,
  RepositorioDeDocumentosGuardados,
} from '../../puertos/puertos-de-baja-de-documentos.js';
import type { RepositorioDeDisputas } from '../../puertos/puertos-de-disputas.js';
import { dtoDeFicha } from '../documentos/dto-de-ficha.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  documentos: RepositorioDeDocumentosGuardados;
  disputas: RepositorioDeDisputas;
  auditoria: Auditoria;
  publicadorEventos: PublicadorEventos;
  reloj: Reloj;
}

export interface PeticionDeCierre {
  documentoId: string;
  resultado: 'retirada' | 'aclarada';
  motivo: string;
  /** El documento vigente con que se aclara (reemplazo o la misma FEL); solo al aclarar. */
  documentoNuevoId?: string;
  /** El destino que cierra (orden `cerrar_disputa`); sin él, se cerró desde el libro. */
  origen?: DestinoDeDocumento;
}

const hechosDe = ({ documento, estado }: DocumentoGuardado) => ({
  vigente: estado === 'vigente',
  proveedorId: documento.proveedorId,
  destino: documento.destino,
  esNota: esNota(documento.tipo),
});

/**
 * Retira o aclara la disputa abierta de un documento anulado. Aclarar pide el documento nuevo (una FEL vigente, no nota, del
 * mismo proveedor y destino, que no haya aclarado otra disputa): la disputa nunca da crédito por sí misma, el crédito llega
 * con ese documento por el camino normal. Con destino Caja chica solo se aclara desde allá. Audita `corregir` y, tras
 * confirmar, publica `disputa_cerrada`.
 */
export class CerrarDisputa {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws RecursoNoEncontrado, DisputaNoAbierta, TextoDeDisputaInvalido.
   * @throws DisputaSeAclaraEnElDestino, DocumentoNuevoNoAclara al aclarar.
   */
  async ejecutar(operador: Operador, peticion: PeticionDeCierre): Promise<void> {
    const motivo = textoDeDisputaValido(peticion.motivo, 'el motivo del cierre');
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, async () => {
      const evento = await this.cerrar(operador, { ...peticion, motivo });
      await publicadorEventos.publicar([evento]);
    });
  }

  private async cerrar(operador: Operador, peticion: PeticionDeCierre) {
    const { documentos, disputas } = this.dependencias;
    const { documentoId, resultado, motivo } = peticion;
    const guardado = await documentos.buscar(documentoId, true);
    if (!guardado) throw new RecursoNoEncontrado('El documento');
    const disputa = exigirAbierta(await disputas.abiertaDe(documentoId));
    const documentoNuevoId = resultado === 'aclarada' ? await this.exigirNuevo(guardado, peticion) : null;
    await disputas.cerrar(disputa.id, {
      situacion: resultado,
      motivo,
      documentoNuevoId,
      cerradaPor: operador.usuarioId,
    });
    await this.auditar(guardado, { resultado, motivo });
    return new DisputaCerrada({
      disputaId: disputa.id,
      documentoId,
      empresaId: operador.empresaId,
      destino: guardado.documento.destino,
      fecha: await this.dependencias.reloj.hoy(operador),
      resultado,
      documentoNuevoId,
    });
  }

  private auditar(guardado: DocumentoGuardado, { resultado, motivo }: Pick<PeticionDeCierre, 'resultado' | 'motivo'>) {
    return this.dependencias.auditoria.registrar({
      recurso: 'libro-de-compras.documentos',
      registroId: guardado.documento.id,
      accion: 'corregir',
      anterior: dtoDeFicha(guardado),
      motivo: `Disputa ${resultado === 'aclarada' ? 'aclarada' : 'retirada'}: ${motivo}`,
    });
  }

  private async exigirNuevo(anulado: DocumentoGuardado, peticion: PeticionDeCierre): Promise<string> {
    const { documentos, disputas } = this.dependencias;
    exigirQueSeAclareEnSuSitio({ destino: anulado.documento.destino, origen: peticion.origen ?? 'libro-de-compras' });
    const { documentoNuevoId } = peticion;
    if (!documentoNuevoId) throw new DocumentoNuevoNoAclara('indique el documento vigente que lo aclara.');
    const nuevo = await documentos.buscar(documentoNuevoId, true);
    if (!nuevo) throw new RecursoNoEncontrado('El documento nuevo');
    exigirQueAclare(hechosDe(anulado), hechosDe(nuevo));
    if (await disputas.yaAclaro(documentoNuevoId)) throw new DocumentoNuevoNoAclara('ya aclaró otra disputa.');
    return documentoNuevoId;
  }
}
