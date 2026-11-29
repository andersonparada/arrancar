import type { Readable } from 'node:stream';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ConstanciaAnulada, ConstanciaDeFacturaEspecial } from '../../../dominio/retenciones/errores-de-retenciones.js';
import { constanciaADto, type ConstanciaRecibidaDto } from '../../dto/retenciones.dto.js';
import type { SolicitudDeArchivoDeConstancia } from '../../dto/solicitud-de-retenciones.js';
import { RECURSO_DE_CONSTANCIAS, type DependenciasDeRetenciones } from './dependencias-de-retenciones.js';

/** El archivo listo para servirse, con un nombre armado por el servidor (nunca el que trajo el usuario). */
export interface ArchivoDeConstanciaAbierto {
  nombre: string;
  tipoMime: string;
  tamanoBytes: number;
  contenido: Readable;
}

const EXTENSIONES: Record<string, string> = { 'application/pdf': 'pdf', 'image/webp': 'webp' };

/**
 * Guarda o reemplaza el archivo de una constancia (PDF o foto). Va en tres tiempos para no retener una conexión
 * mientras qpdf revisa el PDF: (a) una unidad corta que falla rápido, (b) la revisión fuera de toda transacción y (c) la
 * unidad que bloquea y guarda. El archivo anterior se borra (la auditoría `adjuntar` lo deja como estaba).
 */
export class SubirArchivoDeConstancia {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /**
   * @throws RecursoNoEncontrado, ConstanciaAnulada, ConstanciaDeFacturaEspecial (400/404/409 según la regla),
   *   RevisionDePdfSaturada (429), o un error de PDF o de foto (400) si no se acepta el archivo.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeArchivoDeConstancia): Promise<ConstanciaRecibidaDto> {
    const { unidadDeTrabajo, documentos } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, () => this.exigirSubible(solicitud.constanciaId, false));
    const revisado = await documentos.revisar(operador, solicitud.contenido, solicitud.nombre);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const constancia = await this.exigirSubible(solicitud.constanciaId, true);
      const guardado = await documentos.guardarRevisado(operador, revisado, { recursoDueno: RECURSO_DE_CONSTANCIAS });
      await this.dependencias.constancias.ponerArchivo(constancia.id, guardado.id);
      if (constancia.archivoId) await documentos.eliminar(constancia.archivoId, RECURSO_DE_CONSTANCIAS);
      await this.dependencias.auditoria.registrar({
        recurso: RECURSO_DE_CONSTANCIAS,
        registroId: constancia.id,
        accion: 'adjuntar',
        anterior: constanciaADto(constancia),
      });
      return constanciaADto({ ...constancia, archivoId: guardado.id });
    });
  }

  private async exigirSubible(constanciaId: string, bloquear: boolean) {
    const constancia = await this.dependencias.constancias.buscar(constanciaId, bloquear);
    if (!constancia) throw new RecursoNoEncontrado('La constancia');
    if (constancia.estado === 'anulada') throw new ConstanciaAnulada();
    if (constancia.esElDocumento) throw new ConstanciaDeFacturaEspecial();
    return constancia;
  }
}

/** Abre el archivo de una constancia (también la anulada); solo se llega a él por aquí, con el permiso de ver. */
export class AbrirArchivoDeConstancia {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /** @throws RecursoNoEncontrado si la constancia no existe, no tiene archivo o no es de la empresa (404). */
  ejecutar(operador: Operador, constanciaId: string): Promise<ArchivoDeConstanciaAbierto> {
    const { unidadDeTrabajo, consultas, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const archivoId = await consultas.archivoDeLaConstancia(constanciaId);
      if (archivoId === null) throw new RecursoNoEncontrado('El archivo de la constancia');
      const { tipoMime, tamanoBytes, contenido } = await documentos.abrir(archivoId, RECURSO_DE_CONSTANCIAS);
      return { nombre: `constancia.${EXTENSIONES[tipoMime] ?? 'bin'}`, tipoMime, tamanoBytes, contenido };
    });
  }
}
