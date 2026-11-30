import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DestinoDeDocumento } from '../../../dominio/destinos-de-documento.js';
import {
  AVISO_DE_DISPUTA_FUERA_DE_PLAZO,
  exigirDisputable,
  exigirSinDisputaAbierta,
  periodoLimiteDeLaDisputa,
  textoDeDisputaValido,
} from '../../../dominio/disputa-de-anulacion.js';
import { DisputaAbierta } from '../../../dominio/eventos-de-disputa.js';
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

export interface PeticionDeDisputa {
  documentoId: string;
  motivo: string;
  pruebaDePago: string;
  /** El destino que pide la disputa (orden `abrir_disputa`); sin él, se abrió desde el libro. */
  origen?: DestinoDeDocumento;
}

export interface DisputaAbiertaDto {
  disputaId: string;
  /** Primer día del último período con crédito (`AAAA-MM-01`). */
  periodoLimite: string;
  avisos: string[];
}

/**
 * La empresa no reconoce la anulación que hizo el emisor: guarda la disputa sobre el documento anulado (que sigue sin dar
 * crédito) con su motivo, la prueba de pago y el último período con crédito. Audita `corregir` con la ficha del documento
 * y, tras confirmar, publica `disputa_abierta`. No pide período abierto: el documento ya está anulado y no cambia ninguna
 * cifra declarada. Lo usan la ruta y la orden del mediador.
 */
export class AbrirDisputa {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws RecursoNoEncontrado si no existe; TextoDeDisputaInvalido si faltan el motivo o la prueba.
   * @throws DocumentoNoDisputable si no está anulado por su emisor; DisputaYaAbierta si ya hay una abierta.
   */
  async ejecutar(operador: Operador, peticion: PeticionDeDisputa): Promise<DisputaAbiertaDto> {
    const motivo = textoDeDisputaValido(peticion.motivo, 'el motivo de la disputa');
    const pruebaDePago = textoDeDisputaValido(peticion.pruebaDePago, 'la prueba de pago');
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { dto, evento } = await this.abrir(operador, { ...peticion, motivo, pruebaDePago });
      await publicadorEventos.publicar([evento]);
      return dto;
    });
  }

  private async abrir(operador: Operador, peticion: PeticionDeDisputa) {
    const { documentos, disputas } = this.dependencias;
    const { documentoId, motivo, pruebaDePago, origen } = peticion;
    const guardado = await documentos.buscar(documentoId, true);
    if (!guardado) throw new RecursoNoEncontrado('El documento');
    exigirDisputable({ anulado: guardado.estado === 'anulado', causaDeAnulacion: guardado.causaDeAnulacion });
    exigirSinDisputaAbierta(await disputas.abiertaDe(documentoId));
    const periodoLimite = periodoLimiteDeLaDisputa(guardado.documento.fechaEmision);
    const { id } = await disputas.abrir({
      empresaId: operador.empresaId,
      documentoId,
      motivo,
      pruebaDePago,
      periodoLimite,
      origen: origen ?? 'libro-de-compras',
    });
    await this.auditar(guardado, peticion);
    return this.resultado(operador, { guardado, disputaId: id, periodoLimite });
  }

  private auditar(guardado: DocumentoGuardado, { documentoId, motivo, pruebaDePago }: PeticionDeDisputa) {
    return this.dependencias.auditoria.registrar({
      recurso: 'libro-de-compras.documentos',
      registroId: documentoId,
      accion: 'corregir',
      anterior: dtoDeFicha(guardado),
      motivo: `Disputa abierta (prueba: ${pruebaDePago}): ${motivo}`,
    });
  }

  private async resultado(
    operador: Operador,
    { guardado, disputaId, periodoLimite }: { guardado: DocumentoGuardado; disputaId: string; periodoLimite: string },
  ) {
    const hoy = await this.dependencias.reloj.hoy(operador);
    const vencida = `${hoy.slice(0, 7)}-01` > periodoLimite;
    const { id, totales, destino } = guardado.documento;
    return {
      dto: { disputaId, periodoLimite, avisos: vencida ? [AVISO_DE_DISPUTA_FUERA_DE_PLAZO] : [] },
      evento: new DisputaAbierta({
        disputaId,
        documentoId: id,
        empresaId: operador.empresaId,
        destino,
        fecha: hoy,
        ivaEnReclamoCentavos: totales.iva - totales.ivaNoAcreditable,
      }),
    };
  }
}
