import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisoAlAnularUnaReclasificacion } from '../../../dominio/anulacion-de-reclasificacion.js';
import { exigirOtroAnulador, exigirPorAprobar } from '../../../dominio/ajuste.js';
import { AjusteNoAprobado } from '../../../dominio/errores-de-ajuste.js';
import { textoObligatorio } from '../../../dominio/plan-de-documento.js';
import { ajusteSegunLaVista, type AjusteDto, type SolicitudDeRechazo } from '../../dto/ajuste.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { AjusteGuardado } from '../../puertos/repositorio-de-ajustes.js';
import { AnularDocumento } from '../movimientos/anular-documento.js';
import { buscarBloqueando } from './aprobar-ajuste.js';
import { RECURSO_DE_AJUSTES, type DependenciasDeAjustes } from './dependencias-de-ajustes.js';
import { sinCorrecciones } from './guardia-de-correcciones.js';

const MAXIMO_DEL_MOTIVO = 300;

/** Rechaza un ajuste por aprobar, con su motivo: no mueve nada y queda como evidencia. */
export class RechazarAjuste {
  constructor(private readonly dependencias: DependenciasDeAjustes) {}

  /**
   * @throws RecursoNoEncontrado si no existe o no se ve su bodega.
   * @throws AjusteNoPorAprobar si ya no está por aprobar; DocumentoInvalido si falta el motivo.
   */
  async ejecutar(operador: Operador, pedido: SolicitudDeRechazo, vista: VistaDelKardex): Promise<AjusteDto> {
    const { unidadDeTrabajo, ajustes, auditoria, consultasDeAjustes } = this.dependencias;
    const motivo = textoObligatorio(pedido.motivo, 'Motivo', MAXIMO_DEL_MOTIVO);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ajuste = await buscarBloqueando(this.dependencias, pedido.ajusteId);
      exigirPorAprobar(ajuste.estado);
      const anterior = await consultasDeAjustes.obtener(ajuste.id);
      await ajustes.rechazar(ajuste.id, { usuarioId: operador.usuarioId, ahora: new Date(), motivo });
      await auditoria.registrar({
        recurso: RECURSO_DE_AJUSTES,
        registroId: ajuste.id,
        accion: 'descartar',
        anterior,
        motivo,
      });
      return ajusteSegunLaVista(await consultasDeAjustes.obtener(ajuste.id), vista);
    });
  }
}

/** El de una venta anulada responde recordando que la existencia volvió a subir. */
function conAviso(dto: AjusteDto): AjusteDto {
  if (dto.origen !== 'venta_anulada') return dto;
  const aviso = avisoAlAnularUnaReclasificacion({ bodega: dto.bodegaNombre ?? '', fecha: dto.fecha });
  return { ...dto, avisos: [...dto.avisos, aviso] };
}

/** Anula un ajuste aprobado: anula su documento del kardex (solo en un mes abierto) y recalcula el costo desde su fecha. */
export class AnularAjuste {
  private readonly anuladorDelDocumento: AnularDocumento;

  constructor(private readonly dependencias: DependenciasDeAjustes) {
    this.anuladorDelDocumento = new AnularDocumento(dependencias, 'ajuste', sinCorrecciones(dependencias.correcciones));
  }

  /**
   * @throws RecursoNoEncontrado si no existe o no se ve su bodega.
   * @throws AjusteNoAprobado, AnularLoPropio, MesCerrado, ExistenciaNegativa, DocumentoConCorrecciones,
   * DocumentoInvalido (motivo).
   */
  async ejecutar(operador: Operador, pedido: SolicitudDeRechazo, vista: VistaDelKardex): Promise<AjusteDto> {
    const { unidadDeTrabajo, publicadorEventos, consultasDeAjustes } = this.dependencias;
    const motivo = textoObligatorio(pedido.motivo, 'Motivo', MAXIMO_DEL_MOTIVO);
    const dto = await unidadDeTrabajo.ejecutar(operador, async () => {
      await publicadorEventos.publicar(await this.anular(operador, { ajusteId: pedido.ajusteId, motivo }));
      return consultasDeAjustes.obtener(pedido.ajusteId);
    });
    return ajusteSegunLaVista(conAviso(dto), vista);
  }

  private async exigirQueNoSeaQuienLoRegistro(operador: Operador, ajuste: AjusteGuardado): Promise<void> {
    const { aprobarLoPropio, requiereAprobacion } = await this.dependencias.politica.paraEmpresa(operador);
    const { creadoPor, origen, aprobacion } = ajuste;
    exigirOtroAnulador({
      ajuste: { creadoPor, origen, aprobadoPor: aprobacion?.usuarioId ?? null },
      anulador: operador.usuarioId,
      permitido: aprobarLoPropio || !requiereAprobacion,
    });
  }

  private async anular(operador: Operador, pedido: { ajusteId: string; motivo: string }) {
    const { ajustes, auditoria, consultasDeAjustes } = this.dependencias;
    const ajuste = await buscarBloqueando(this.dependencias, pedido.ajusteId);
    const documentoId = await ajustes.documentoDelAjuste(ajuste.id);
    if (ajuste.estado !== 'aprobado' || !documentoId) throw new AjusteNoAprobado();
    await this.exigirQueNoSeaQuienLoRegistro(operador, ajuste);
    const anterior = await consultasDeAjustes.obtener(ajuste.id);
    const eventos = await this.anuladorDelDocumento.anularEnLaTransaccion(operador, {
      documentoId,
      motivo: pedido.motivo,
    });
    await ajustes.anular(ajuste.id, { usuarioId: operador.usuarioId, ahora: new Date(), motivo: pedido.motivo });
    await auditoria.registrar({
      recurso: RECURSO_DE_AJUSTES,
      registroId: ajuste.id,
      accion: 'anular',
      anterior,
      motivo: pedido.motivo,
    });
    return eventos;
  }
}
