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
import { ActaDePerdidaYaAdjunta, DeclaracionPideAnular } from '../../errores-de-perdidas.js';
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

const AVISO_DE_EJERCICIO_ANTERIOR = {
  codigo: 'soporte_de_ejercicio_anterior',
  mensaje:
    'La pérdida es de un año anterior: avise a su contador, que revisa si debe rectificar la declaración de ese ' +
    'año. Si el gasto quedó en la contabilidad de ese año, la de este año no cambia.',
} as const;

/** Con `soloLaPrimera`, lo que puede quien registra pérdidas sin poder anularlas. */
function exigirQueBasteConRegistrar(perdida: Perdida, declaracion: DeclaracionDeSoporte): void {
  const impedimento = perdida.impedimentoParaSoloRegistrar(declaracion);
  if (impedimento === 'acta_ya_adjunta') throw new ActaDePerdidaYaAdjunta();
  if (impedimento) throw new DeclaracionPideAnular();
}

/** La pérdida como destino del documento: se ve, no está anulada y conserva el acta que se reemplaza. */
class ActaComoDestino implements DestinoDeDocumento<PerdidaDto> {
  readonly recurso = RECURSO_DE_PERDIDAS;
  readonly conservaElAnterior = true;
  readonly registroId: string;
  private perdida: Perdida | null = null;
  private anterior: Record<string, unknown> = {};
  private avisos: PerdidaDto['avisos'] = [];
  private readonly operador: Operador;
  private readonly pedido: PedidoDeActaDePerdida;
  private readonly soloLaPrimera: boolean;

  constructor(
    private readonly dependencias: DependenciasDelActa,
    subida: SubidaDeActa,
  ) {
    ({ operador: this.operador, pedido: this.pedido, soloLaPrimera: this.soloLaPrimera } = subida);
    this.registroId = this.pedido.perdidaId;
  }

  async cargar(): Promise<string | null> {
    const perdida = await perdidaExistente(this.dependencias, this.registroId);
    perdida.exigirQueAdmitaActa();
    if (this.soloLaPrimera) exigirQueBasteConRegistrar(perdida, this.pedido.declaracion);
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
    const dto = await this.dependencias.consultas.obtener(this.registroId);
    return perdidaParaVer({ ...dto, avisos: [...dto.avisos, ...this.avisos] }, this.pedido.vista);
  }

  /** Lee el ciclo sin bloquearlo: no se toca su costo, y el acta llega aunque ya esté cerrado. */
  private async reclasificar(perdida: Perdida): Promise<void> {
    const { ciclos, reloj, publicadorDeEventos } = this.dependencias;
    const ciclo = await ciclos.buscar(Identificador.desde(perdida.instantanea().cicloId));
    if (!ciclo) throw new RecursoNoEncontrado('El ciclo');
    const fecha = await reloj.hoy(this.operador);
    const datos = datosDeEventoDePerdida({ empresaId: this.operador.empresaId, ciclo, perdida, fecha });
    const fechaDeLaPerdida = perdida.instantanea().fecha;
    await publicadorDeEventos.publicar([new PerdidaReclasificada({ ...datos, fechaDeLaPerdida })]);
    if (fechaDeLaPerdida.slice(0, 4) < fecha.slice(0, 4)) this.avisos = [AVISO_DE_EJERCICIO_ANTERIOR];
  }
}

interface SubidaDeActa {
  operador: Operador;
  pedido: PedidoDeActaDePerdida;
  soloLaPrimera: boolean;
}

/**
 * El primer documento de una pérdida, de quien la registra (`perdidas.crear`): no cambia la contabilidad. La regla se
 * revisa con la pérdida bloqueada, así que de dos primeras subidas a la vez solo entra una.
 */
export class AdjuntarPrimeraActaDePerdida {
  private readonly adjuntador: AdjuntadorDeDocumento;

  constructor(private readonly dependencias: DependenciasDelActa) {
    this.adjuntador = new AdjuntadorDeDocumento(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado si la pérdida no existe o el operador no la ve.
   * @throws ActaDePerdidaAnulada o ActaDePerdidaYaAdjunta si no admite un primer documento.
   * @throws DeclaracionPideAnular si lo declarado cambia el soporte o la referencia.
   */
  ejecutar(operador: Operador, pedido: PedidoDeActaDePerdida): Promise<PerdidaDto> {
    const destino = new ActaComoDestino(this.dependencias, { operador, pedido, soloLaPrimera: true });
    return this.adjuntador.adjuntar(operador, pedido, destino);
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
    const destino = new ActaComoDestino(this.dependencias, { operador, pedido, soloLaPrimera: false });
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
