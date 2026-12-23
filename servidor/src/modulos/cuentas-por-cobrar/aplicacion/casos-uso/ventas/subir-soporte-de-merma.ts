import type {
  DocumentoRevisado,
  DocumentosProtegidos,
} from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RECURSO_DE_SOPORTES_DE_AJUSTE } from '../../../../core/contratos/inventarios-ordenes.contratos.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Archivo {
  contenido: Buffer;
  nombre: string | null;
}

/**
 * Sube el acta o la denuncia de una merma **antes** de anular la venta: revisar un PDF es lento y no debe tener la venta
 * bloqueada. Queda con el dueño de los soportes de ajustes, para abrirlo por Inventarios; si al final no se anula,
 * queda guardado sin uso.
 */
export class SubirSoporteDeMerma extends CasoDeUsoConFuncion<Archivo, { archivoId: string }, DocumentoRevisado> {
  readonly requisito = exento('Solo guarda el archivo; la anulación que lo usa no exige ninguna función');

  constructor(private readonly dependencias: { guardia: GuardiaDeFunciones; documentos: DocumentosProtegidos }) {
    super(dependencias.guardia);
  }

  /** @throws RevisionDePdfSaturada (429), o un error de PDF o de foto (400), si no se acepta el archivo. */
  protected override antesDeAbrir(operador: Operador, archivo: Archivo): Promise<DocumentoRevisado> {
    return this.dependencias.documentos.revisar(operador, archivo.contenido, archivo.nombre);
  }

  protected async correr(operador: Operador, _archivo: Archivo, revisado: DocumentoRevisado) {
    const { id } = await this.dependencias.documentos.guardarRevisado(operador, revisado, {
      recursoDueno: RECURSO_DE_SOPORTES_DE_AJUSTE,
    });
    return { archivoId: id };
  }
}
