import { anioConNumero } from '../../../../core/compartido/dominio/numero-con-anio.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  abrirDocumentoAdjunto,
  type DocumentoAdjuntoAbierto,
} from '../../../../core/compartido/aplicacion/documento-adjunto.js';
import type { DocumentoRevisado } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CastigoNoVigente } from '../../../dominio/errores-de-castigos.js';
import { RECURSO_DE_CASTIGOS, type DependenciasDeCastigos } from '../../apoyo/castigos/dependencias-de-castigos.js';
import { bloquearCastigoVigente, leerCastigo } from '../../apoyo/castigos/leer-castigo.js';
import type { CastigoDto } from '../../dto/castigo.dto.js';
import { CasoDeUsoConFuncion, exento, requiere } from '../../guardia-de-funciones.js';

export interface PeticionDeArchivo {
  castigoId: string;
  contenido: Buffer;
  nombre: string | null;
}

/** Guarda o reemplaza el archivo (PDF o foto) del respaldo de un castigo vigente. */
export class AdjuntarArchivoDeCastigo extends CasoDeUsoConFuncion<PeticionDeArchivo, CastigoDto, DocumentoRevisado> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeCastigos) {
    super(dependencias.guardia);
  }

  /**
   * El core lo revisa (por lo que es) antes de abrir la transacción: la revisión es lenta y usa su propia conexión.
   * Antes se comprueba, sin bloquear filas, que no se vaya a rechazar; dentro se repite con bloqueo.
   * @throws RecursoNoEncontrado, CastigoNoVigente, FuncionNoDisponible
   * @throws RevisionDePdfSaturada (429), o un error de PDF o de foto (400), si el core no acepta el archivo.
   */
  protected override async antesDeAbrir(operador: Operador, archivo: PeticionDeArchivo): Promise<DocumentoRevisado> {
    const { guardia, castigos, archivos } = this.dependencias;
    await guardia.ejecutar(operador, this.requisito, async () => {
      const castigo = await castigos.buscar(archivo.castigoId);
      if (!castigo) throw new RecursoNoEncontrado('El castigo');
      if (castigo.estado !== 'vigente') throw new CastigoNoVigente();
    });
    return archivos.revisar(operador, archivo.contenido, archivo.nombre);
  }

  /** @throws RecursoNoEncontrado, CastigoNoVigente */
  protected async correr(
    operador: Operador,
    { castigoId }: PeticionDeArchivo,
    revisado: DocumentoRevisado,
  ): Promise<CastigoDto> {
    const { castigo } = await bloquearCastigoVigente(this.dependencias, castigoId);
    const { archivos, castigos, auditoria, rastros } = this.dependencias;
    const reemplazado = castigo.archivoId ? await rastros.de(castigo.archivoId) : null;
    const guardado = await archivos.guardarRevisado(operador, revisado, { recursoDueno: RECURSO_DE_CASTIGOS });
    await castigos.ponerArchivo(castigo.id, guardado.id);
    if (castigo.archivoId) await archivos.eliminar(castigo.archivoId, RECURSO_DE_CASTIGOS);
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_CASTIGOS, registroId: castigo.id, accion: 'adjuntar' },
      anterior: { habiaArchivo: castigo.archivoId !== null, archivo: reemplazado },
    });
    return leerCastigo(this.dependencias, operador, castigo.id);
  }
}

/** Abre el archivo del respaldo, solo por la ruta del módulo y con el permiso de ver. */
export class AbrirArchivoDeCastigo extends CasoDeUsoConFuncion<string, DocumentoAdjuntoAbierto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeCastigos) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado, DocumentoAdjuntoInexistente */
  protected async correr(_operador: Operador, castigoId: string): Promise<DocumentoAdjuntoAbierto> {
    const castigo = await this.dependencias.castigos.buscar(castigoId);
    if (!castigo) throw new RecursoNoEncontrado('El castigo');
    return abrirDocumentoAdjunto(this.dependencias.archivos, {
      archivoId: castigo.archivoId,
      recurso: RECURSO_DE_CASTIGOS,
      nombre: `castigo-${anioConNumero(castigo.anioDeNumero, castigo.numero)}`,
      descripcion: 'El castigo no tiene archivo de respaldo.',
    });
  }
}
