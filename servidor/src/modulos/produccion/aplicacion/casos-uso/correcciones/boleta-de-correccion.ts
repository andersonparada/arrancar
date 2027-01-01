import { CorreccionNoEncontrada } from '../../errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirPedida } from '../../../dominio/correccion.js';
import { correccionSegunLaVista, type CorreccionDto, type VistaDeCorrecciones } from '../../dto/correccion.dto.js';
import type { BoletaAbierta } from '../../puertos/entorno-de-correcciones.js';
import { RECURSO_DE_CORRECCIONES, type DependenciasDeCorrecciones } from './dependencias-de-correcciones.js';

export interface BoletaSubida {
  correccionId: string;
  contenido: Buffer;
  nombre: string | null;
}

/** Solo quien pidió la corrección adjunta su boleta, mientras esté pendiente; en tres tiempos, como los soportes. */
export class SubirBoleta {
  constructor(private readonly dependencias: DependenciasDeCorrecciones) {}

  /** @throws CorreccionNoEncontrada, CorreccionNoPendiente y los de la revisión del archivo. */
  async ejecutar(operador: Operador, boleta: BoletaSubida, vista: VistaDeCorrecciones): Promise<CorreccionDto> {
    const { unidadDeTrabajo, documentos, correcciones, auditoria } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, () => this.cargar(operador, boleta.correccionId, false));
    const revisado = await documentos.revisar(operador, boleta.contenido, boleta.nombre);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await this.cargar(operador, boleta.correccionId, true);
      const guardado = await documentos.guardarRevisado(operador, revisado, { recursoDueno: RECURSO_DE_CORRECCIONES });
      await correcciones.ponerBoleta(anterior.id, guardado.id);
      if (anterior.boletaArchivoId) await documentos.eliminar(anterior.boletaArchivoId, RECURSO_DE_CORRECCIONES);
      await auditoria.registrar({
        ...{ recurso: RECURSO_DE_CORRECCIONES, registroId: anterior.id, accion: 'adjuntar' as const },
        anterior: { habiaBoleta: anterior.boletaArchivoId !== null },
      });
      return correccionSegunLaVista((await correcciones.buscar(anterior.id))!, vista);
    });
  }

  private async cargar(operador: Operador, correccionId: string, bloquear: boolean) {
    const correccion = await this.dependencias.correcciones.buscar(correccionId, { bloquear });
    if (!correccion || correccion.creadoPor !== operador.usuarioId) throw new CorreccionNoEncontrada();
    exigirPedida(correccion.estado);
    return correccion;
  }
}

export class AbrirBoleta {
  constructor(private readonly dependencias: DependenciasDeCorrecciones) {}

  /** @throws CorreccionNoEncontrada si no existe, no se ve o no tiene boleta. */
  ejecutar(operador: Operador, correccionId: string): Promise<BoletaAbierta> {
    const { unidadDeTrabajo, correcciones, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const correccion = await correcciones.buscar(correccionId);
      if (!correccion?.boletaArchivoId) throw new CorreccionNoEncontrada();
      return documentos.abrir(correccion.boletaArchivoId, RECURSO_DE_CORRECCIONES);
    });
  }
}
