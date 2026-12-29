import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  abrirDocumentoAdjunto,
  type DocumentoAdjuntoAbierto,
} from '../../../../core/compartido/aplicacion/documento-adjunto.js';
import type { DocumentoRevisado } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { anioConNumero } from '../../../../core/compartido/dominio/numero-con-anio.js';
import { RECURSO_DE_COMPENSACIONES } from '../../../dominio/compensaciones/compensacion.js';
import { ArchivoDeCompensacionYaPuesto, CompensacionYaAnulada } from '../../../dominio/compensaciones/errores.js';
import type { DependenciasDeCompensaciones } from '../../apoyo/compensaciones/dependencias-de-compensaciones.js';
import type { DetalleDeCompensacionDto } from '../../dto/compensacion.dto.js';
import { CasoDeUsoConFuncion, exento, requiere } from '../../guardia-de-funciones.js';
import type { CompensacionLeida } from '../../puertos/puertos-de-compensaciones.js';
import { detalleDeCompensacion } from './leer-compensaciones.js';

export interface PeticionDeArchivoDeCompensacion {
  id: string;
  contenido: Buffer;
  nombre: string | null;
}

/** La compensación vigente y todavía sin archivo: el papel firmado se guarda una sola vez y no se reemplaza. */
async function admiteArchivo(
  { lecturas }: Pick<DependenciasDeCompensaciones, 'lecturas'>,
  id: string,
): Promise<CompensacionLeida> {
  const leida = await lecturas.buscar(id);
  if (!leida) throw new RecursoNoEncontrado('La compensación');
  if (leida.estado !== 'vigente') throw new CompensacionYaAnulada();
  if (leida.archivoId) throw new ArchivoDeCompensacionYaPuesto();
  return leida;
}

/** Guarda el acuerdo firmado (PDF o foto) de una compensación vigente. */
export class AdjuntarArchivoDeCompensacion extends CasoDeUsoConFuncion<
  PeticionDeArchivoDeCompensacion,
  DetalleDeCompensacionDto,
  DocumentoRevisado
> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeCompensaciones) {
    super(dependencias.guardia);
  }

  /**
   * El core lo revisa antes de abrir la transacción (la revisión es lenta); dentro se repite todo con la fila bloqueada.
   * @throws RecursoNoEncontrado, CompensacionYaAnulada, ArchivoDeCompensacionYaPuesto y los de PDF o foto del core.
   */
  protected override async antesDeAbrir(
    operador: Operador,
    archivo: PeticionDeArchivoDeCompensacion,
  ): Promise<DocumentoRevisado> {
    const { guardia, archivos } = this.dependencias;
    await guardia.ejecutar(operador, this.requisito, async () => {
      await admiteArchivo(this.dependencias, archivo.id);
    });
    return archivos.revisar(operador, archivo.contenido, archivo.nombre);
  }

  /** @throws RecursoNoEncontrado, CompensacionYaAnulada, ArchivoDeCompensacionYaPuesto */
  protected async correr(
    operador: Operador,
    { id }: PeticionDeArchivoDeCompensacion,
    revisado: DocumentoRevisado,
  ): Promise<DetalleDeCompensacionDto> {
    const { compensaciones, archivos, auditoria } = this.dependencias;
    await compensaciones.bloquear(id);
    await admiteArchivo(this.dependencias, id);
    const guardado = await archivos.guardarRevisado(operador, revisado, { recursoDueno: RECURSO_DE_COMPENSACIONES });
    await compensaciones.ponerArchivo(id, guardado.id);
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_COMPENSACIONES, registroId: id, accion: 'adjuntar' },
      anterior: { habiaArchivo: false },
    });
    return detalleDeCompensacion(this.dependencias, id);
  }
}

/** Abre el acuerdo firmado, solo por la ruta del módulo y con el permiso de ver. */
export class AbrirArchivoDeCompensacion extends CasoDeUsoConFuncion<string, DocumentoAdjuntoAbierto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeCompensaciones) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado, DocumentoAdjuntoInexistente */
  protected async correr(_operador: Operador, id: string): Promise<DocumentoAdjuntoAbierto> {
    const leida = await this.dependencias.lecturas.buscar(id);
    if (!leida) throw new RecursoNoEncontrado('La compensación');
    return abrirDocumentoAdjunto(this.dependencias.archivos, {
      archivoId: leida.archivoId,
      recurso: RECURSO_DE_COMPENSACIONES,
      nombre: `compensacion-${anioConNumero(leida.anioDeNumero, leida.numero)}`,
      descripcion: 'La compensación no tiene el acuerdo adjunto.',
    });
  }
}
