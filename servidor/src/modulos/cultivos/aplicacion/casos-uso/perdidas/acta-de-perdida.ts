import {
  abrirDocumentoAdjunto,
  AdjuntadorDeDocumento,
  type DestinoDeDocumento,
  type DocumentoAdjuntoAbierto,
} from '../../../../core/compartido/aplicacion/documento-adjunto.js';
import type {
  DocumentoGuardado,
  DocumentosProtegidos,
} from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { PerdidaReclasificada } from '../../../dominio/eventos-de-cosechas.js';
import type { DeclaracionDeSoporte, Perdida } from '../../../dominio/perdida.js';
import type { PerdidaDto, VistaDePerdidas } from '../../dto/perdida.dto.js';
import { datosDeEventoDePerdida } from './datos-de-perdida-para-otros.js';
import type { DependenciasDePerdidas } from './dependencias-de-perdidas.js';
import { perdidaParaVer } from './recortar-perdida.js';

/** El recurso de la auditoría de las pérdidas y el `recurso_dueno` de sus actas. */
export const RECURSO_DE_PERDIDAS = 'cultivos.perdidas';

export interface DependenciasDelActa extends DependenciasDePerdidas {
  documentos: DocumentosProtegidos;
}

/** El archivo que se sube (aún sin revisar), lo que documenta y quién mira. */
export interface PedidoDeActaDePerdida {
  perdidaId: string;
  contenido: Buffer;
  nombre: string | null;
  declaracion: DeclaracionDeSoporte;
  vista: VistaDePerdidas;
}

async function perdidaExistente(dependencias: DependenciasDelActa, perdidaId: string): Promise<Perdida> {
  const perdida = await dependencias.repositorio.buscarBloqueando(Identificador.desde(perdidaId));
  if (!perdida) throw new RecursoNoEncontrado('La pérdida');
  return perdida;
}

/** La pérdida como destino del documento: se ve, no está anulada y conserva el acta que se reemplaza. */
class ActaComoDestino implements DestinoDeDocumento<PerdidaDto> {
  readonly recurso = RECURSO_DE_PERDIDAS;
  readonly conservaElAnterior = true;
  readonly registroId: string;
  private perdida: Perdida | null = null;
  private anterior: Record<string, unknown> = {};

  constructor(
    private readonly dependencias: DependenciasDelActa,
    private readonly operador: Operador,
    private readonly pedido: PedidoDeActaDePerdida,
  ) {
    this.registroId = pedido.perdidaId;
  }

  async cargar(): Promise<string | null> {
    const perdida = await perdidaExistente(this.dependencias, this.registroId);
    perdida.exigirQueAdmitaActa();
    const { acta } = perdida.instantanea();
    this.perdida = perdida;
    this.anterior = { ...(await this.dependencias.consultas.obtener(this.registroId)), ...acta };
    return acta?.archivoId ?? null;
  }

  async poner(archivoId: string, { sha256 }: DocumentoGuardado): Promise<void> {
    if (!this.perdida) throw new Error('Se puso el acta antes de leer la pérdida.');
    const ganaActa = this.perdida.ponerActa({ archivoId, sha256 }, this.pedido.declaracion);
    await this.dependencias.repositorio.guardarActa(this.perdida);
    if (ganaActa) await this.reclasificar(this.perdida);
  }

  describir(): Record<string, unknown> {
    return this.anterior;
  }

  async resultado(): Promise<PerdidaDto> {
    return perdidaParaVer(await this.dependencias.consultas.obtener(this.registroId), this.pedido.vista);
  }

  /** Lee el ciclo sin bloquearlo: no se toca su costo, y el acta llega aunque ya esté cerrado. */
  private async reclasificar(perdida: Perdida): Promise<void> {
    const { ciclos, reloj, publicadorDeEventos } = this.dependencias;
    const ciclo = await ciclos.buscar(Identificador.desde(perdida.instantanea().cicloId));
    if (!ciclo) throw new RecursoNoEncontrado('El ciclo');
    const datos = datosDeEventoDePerdida({
      empresaId: this.operador.empresaId,
      ciclo,
      perdida,
      fecha: await reloj.hoy(this.operador),
    });
    await publicadorDeEventos.publicar([new PerdidaReclasificada(datos)]);
  }
}

/**
 * Guarda o reemplaza el acta (PDF o foto) de una pérdida vigente. El archivo reemplazado no se borra (CU-P25): sostiene
 * el IVA y la deducción, y la auditoría permanente `adjuntar` dice cuál era y su huella. No existe quitarla.
 */
export class SubirActaDePerdida {
  private readonly adjuntador: AdjuntadorDeDocumento;

  constructor(private readonly dependencias: DependenciasDelActa) {
    this.adjuntador = new AdjuntadorDeDocumento(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado si la pérdida no existe o el operador no la ve.
   * @throws ActaDePerdidaAnulada si está anulada (qpdf ni se llama).
   * @throws PerdidaInvalida si el soporte declarado es menor que el que tenía.
   * @throws RevisionDePdfSaturada (429), o un error de PDF o de foto (400), si el core no acepta el archivo.
   */
  ejecutar(operador: Operador, pedido: PedidoDeActaDePerdida): Promise<PerdidaDto> {
    const destino = new ActaComoDestino(this.dependencias, operador, pedido);
    return this.adjuntador.adjuntar(operador, pedido, destino);
  }
}

/** Abre el acta de una pérdida (también anulada); solo se llega a ella por aquí, con `perdidas.ver`. */
export class AbrirActaDePerdida {
  constructor(private readonly dependencias: DependenciasDelActa) {}

  /** @throws RecursoNoEncontrado si no existe o no se ve; DocumentoAdjuntoInexistente si aún no tiene acta. */
  ejecutar(operador: Operador, perdidaId: string): Promise<DocumentoAdjuntoAbierto> {
    const { unidadDeTrabajo, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { acta, anio, numero } = (await perdidaExistente(this.dependencias, perdidaId)).instantanea();
      return abrirDocumentoAdjunto(documentos, {
        archivoId: acta?.archivoId ?? null,
        recurso: RECURSO_DE_PERDIDAS,
        // Con el correlativo sin año, `anio` es 0 y no se nombra.
        nombre: ['acta-de-perdida', anio || null, numero].filter(Boolean).join('-'),
        descripcion: 'El acta de la pérdida',
      });
    });
  }
}
