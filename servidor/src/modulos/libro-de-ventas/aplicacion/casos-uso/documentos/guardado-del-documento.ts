import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { DocumentoDeVenta } from '../../../dominio/documento-de-venta.js';
import type { LiquidacionDeDocumento } from '../../../dominio/liquidacion/liquidacion-de-documento.js';
import type { RepositorioDeDocumentosDeVenta } from '../../puertos/puertos-de-documentos.js';
import type { EnlaceConLaBandeja } from '../../puertos/puertos-de-la-bandeja.js';
import type { RetencionesAlRegistrar, RetencionesPreparadas } from '../retenciones/retenciones-al-registrar.js';
import type { LiquidacionesDelDocumento } from './liquidaciones-del-documento.js';
import { partidaDeUnMesCerrado, type DependenciasDelMesCerrado } from './mes-cerrado-en-contabilidad.js';

interface Dependencias extends DependenciasDelMesCerrado {
  repositorio: RepositorioDeDocumentosDeVenta;
  bandeja: EnlaceConLaBandeja;
  retencionesAlRegistrar: RetencionesAlRegistrar;
  auditoria: Auditoria;
}

export interface LoQueSeGuarda {
  retenciones: RetencionesPreparadas;
  liquidaciones: readonly LiquidacionDeDocumento[];
  confirmacion: string | null;
  tipoFueraDelRegimen: string | null;
  motivoDelMesDeclarado?: string | null | undefined;
  /** Cubre ventas ya anotadas sin factura. */
  ligada: boolean;
}

/** El documento con sus líneas, el enlace con la bandeja, sus retenciones y su liquidación, en ese orden (las llaves lo exigen). */
export class GuardadoDelDocumento {
  constructor(
    private readonly dependencias: Dependencias,
    private readonly liquidaciones: LiquidacionesDelDocumento,
  ) {}

  async guardar(documento: DocumentoDeVenta, preparado: LoQueSeGuarda): Promise<void> {
    await this.dependencias.repositorio.agregar(documento);
    if (preparado.ligada) await this.dependencias.repositorio.marcarLigaDeVentas(documento.id);
    await this.enlazarConLaBandeja(documento);
    await this.dependencias.retencionesAlRegistrar.guardar(preparado.retenciones);
    await this.liquidaciones.guardar(preparado.liquidaciones);
    const { confirmacion, tipoFueraDelRegimen } = preparado;
    await this.auditarLaConfirmacion(documento.id, confirmacion && `fesp_a_persona_juridica: ${confirmacion}`);
    await this.auditarLaConfirmacion(documento.id, tipoFueraDelRegimen);
    const { motivoDelMesDeclarado: mes } = preparado;
    await this.auditarLaConfirmacion(documento.id, mes ? `mes_declarado: ${mes}` : null);
  }

  /** Con el mes ya cerrado en Contabilidad, la ficha dirá siempre dónde quedó la partida. */
  async anotarElMesCerrado(documento: DocumentoDeVenta, operador: Operador): Promise<void> {
    const partidaEn = await partidaDeUnMesCerrado(this.dependencias, operador, documento.fechaEmision);
    if (partidaEn) await this.dependencias.repositorio.marcarPartidaEn(documento.id, partidaEn);
  }

  /** Un documento con FEL deja `registrado` la fila de la bandeja de la SAT con esa autorización, si la hay. */
  private async enlazarConLaBandeja(documento: DocumentoDeVenta): Promise<void> {
    if (documento.autorizacionFel) await this.dependencias.bandeja.enlazar(documento.autorizacionFel, documento.id);
  }

  /** Lo que se registró contra una advertencia deja constancia de quién lo confirmó y por qué. */
  private async auditarLaConfirmacion(documentoId: string, motivo: string | null): Promise<void> {
    if (motivo === null) return;
    const guardado = await this.dependencias.repositorio.buscar(documentoId, false);
    await this.dependencias.auditoria.registrar({
      recurso: 'libro-de-ventas.documentos',
      registroId: documentoId,
      accion: 'confirmar',
      anterior: guardado!.ficha,
      motivo,
    });
  }
}
