import {
  abrirDocumentoAdjunto,
  AdjuntadorDeDocumento,
  type DestinoDeDocumento,
  type DocumentoAdjuntoAbierto,
} from '../../../../core/compartido/aplicacion/documento-adjunto.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { MedicionYaAnulada } from '../../../dominio/errores-de-parcela.js';
import type { Medicion, MedicionId } from '../../../dominio/medicion.js';
import type { FichaDeParcelaDto } from '../../dto/parcela.dto.js';
import { fichaDeParcela, parcelaExistente, type DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';

/** El recurso de la auditoría de las mediciones y el `recurso_dueno` de su plano. */
export const RECURSO_DE_MEDICIONES = 'parcelas.mediciones';

/** El archivo que se sube: lo que mandó el navegador (aún sin revisar) y el nombre con que lo mandó. */
export interface PedidoDePlano {
  medicionId: string;
  contenido: Buffer;
  nombre: string | null;
}

/** El plano de la medición como destino del documento: se comprueba que la parcela se ve y que no está anulada. */
class PlanoComoDestino implements DestinoDeDocumento<FichaDeParcelaDto> {
  readonly recurso = RECURSO_DE_MEDICIONES;
  private medicion: Medicion | null = null;
  private parcelaId = '';

  constructor(
    private readonly dependencias: DependenciasDeParcelas,
    readonly registroId: string,
    private readonly operador: Operador,
  ) {}

  async cargar(bloqueando: boolean): Promise<string | null> {
    const { consultasDeMediciones, mediciones, repositorio } = this.dependencias;
    this.parcelaId = (await consultasDeMediciones.obtener(this.registroId)).parcelaId;
    await parcelaExistente(repositorio, this.parcelaId);
    const id = Identificador.desde(this.registroId) as MedicionId;
    const medicion = bloqueando ? await mediciones.buscarBloqueando(id) : await mediciones.buscar(id);
    if (!medicion) throw new RecursoNoEncontrado('La medición');
    if (medicion.instantanea().estado !== 'vigente') throw new MedicionYaAnulada();
    this.medicion = medicion;
    return medicion.instantanea().archivoId;
  }

  async poner(archivoId: string): Promise<void> {
    if (!this.medicion) throw new Error('Se puso el plano antes de leer la medición.');
    this.medicion.adjuntarArchivo(archivoId);
    await this.dependencias.mediciones.guardar(this.medicion);
  }

  describir(): Record<string, unknown> {
    return { documento: 'plano', parcelaId: this.parcelaId };
  }

  resultado(): Promise<FichaDeParcelaDto> {
    return fichaDeParcela(this.dependencias, this.operador, this.parcelaId);
  }
}

/**
 * Guarda o reemplaza el plano (PDF o foto) de una medición vigente; el anterior se borra y la auditoría `adjuntar` lo
 * anota. Una medición anulada es solo rastro y no recibe archivos.
 */
export class SubirPlanoDeMedicion {
  private readonly adjuntador: AdjuntadorDeDocumento;

  constructor(private readonly dependencias: DependenciasDeParcelas) {
    this.adjuntador = new AdjuntadorDeDocumento(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado si la medición no existe o la parcela no es del alcance del operador.
   * @throws MedicionYaAnulada si la medición está anulada (qpdf ni se llama).
   * @throws RevisionDePdfSaturada (429), o un error de PDF o de foto (400), si el core no acepta el archivo.
   */
  ejecutar(operador: Operador, { medicionId, contenido, nombre }: PedidoDePlano): Promise<FichaDeParcelaDto> {
    const destino = new PlanoComoDestino(this.dependencias, medicionId, operador);
    return this.adjuntador.adjuntar(operador, { contenido, nombre }, destino);
  }
}

/** Abre el plano de una medición (también anulada); solo se llega a él por aquí, con el permiso de ver parcelas. */
export class AbrirPlanoDeMedicion {
  constructor(private readonly dependencias: DependenciasDeParcelas) {}

  /** @throws RecursoNoEncontrado si no existe o no se ve; DocumentoAdjuntoInexistente si aún no tiene plano. */
  ejecutar(operador: Operador, medicionId: string): Promise<DocumentoAdjuntoAbierto> {
    const { unidadDeTrabajo, consultasDeMediciones, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const medicion = await consultasDeMediciones.obtener(medicionId);
      return abrirDocumentoAdjunto(documentos, {
        archivoId: medicion.archivoId,
        recurso: RECURSO_DE_MEDICIONES,
        nombre: 'plano-de-la-medicion',
        descripcion: 'El plano de la medición',
      });
    });
  }
}
