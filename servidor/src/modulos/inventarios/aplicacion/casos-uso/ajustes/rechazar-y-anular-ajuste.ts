import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisoAlAnularUnaReclasificacion } from '../../../dominio/anulacion-de-reclasificacion.js';
import { exigirOtroAnulador, exigirPorAprobar, motivoConLoDelDueno } from '../../../dominio/ajuste.js';
import { AVISO_AL_RECHAZAR_UNA_PERDIDA } from '../../../dominio/apartado-por-perdida.js';
import { AjusteNoAprobado } from '../../../dominio/errores-de-ajuste.js';
import { textoObligatorio } from '../../../dominio/plan-de-documento.js';
import { ajusteSegunLaVista, type AjusteDto, type SolicitudDeRechazo } from '../../dto/ajuste.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { AjusteGuardado } from '../../puertos/repositorio-de-ajustes.js';
import { avisosAlAnularFacturado, facturasAnotadas } from '../../../dominio/avisos-de-soporte.js';
import { AnularDocumento } from '../movimientos/anular-documento.js';
import { soporteAlAnularCorreccion } from '../soporte-y-factura/soporte-al-anular-correccion.js';
import { buscarBloqueando } from './aprobar-ajuste.js';
import { RECURSO_DE_AJUSTES, type DependenciasDeAjustes } from './dependencias-de-ajustes.js';
import { sinCorrecciones } from './guardia-de-correcciones.js';
import { sobreLoPropio } from './sobre-lo-propio.js';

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
      const dto = ajusteSegunLaVista(await consultasDeAjustes.obtener(ajuste.id), vista);
      if (ajuste.origen !== 'produccion') return dto;
      return { ...dto, avisos: [...dto.avisos, AVISO_AL_RECHAZAR_UNA_PERDIDA] };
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
    const { dto, avisos } = await unidadDeTrabajo.ejecutar(operador, async () => {
      const anulado = await this.anular(operador, { ajusteId: pedido.ajusteId, motivo, verCostos: vista.verCostos });
      await publicadorEventos.publicar(anulado.eventos);
      return { dto: await consultasDeAjustes.obtener(pedido.ajusteId), avisos: anulado.avisos };
    });
    const respuesta = ajusteSegunLaVista(conAviso(dto), vista);
    return { ...respuesta, avisos: [...respuesta.avisos, ...avisos] };
  }

  /** Devuelve si lo anula el dueño que lo registró, para decirlo en la auditoría. */
  private async exigirQueNoSeaQuienLoRegistro(operador: Operador, ajuste: AjusteGuardado): Promise<boolean> {
    const { creadoPor, origen, aprobacion } = ajuste;
    const { permitido, porElDueno } = await sobreLoPropio(this.dependencias.politica, operador, creadoPor);
    exigirOtroAnulador({
      ajuste: { creadoPor, origen, aprobadoPor: aprobacion?.usuarioId ?? null },
      anulador: operador.usuarioId,
      permitido,
    });
    return porElDueno;
  }

  private async dejarAnulado(
    operador: Operador,
    datos: { ajusteId: string; motivo: string; anterior: AjusteDto; porElDueno: boolean },
  ): Promise<void> {
    const { ajusteId, motivo, anterior, porElDueno } = datos;
    const { ajustes, auditoria } = this.dependencias;
    await ajustes.anular(ajusteId, { usuarioId: operador.usuarioId, ahora: new Date(), motivo });
    const entrada = { recurso: RECURSO_DE_AJUSTES, registroId: ajusteId, accion: 'anular' as const };
    await auditoria.registrar({ ...entrada, anterior, motivo: motivoConLoDelDueno(motivo, porElDueno) });
  }

  private async anular(operador: Operador, pedido: { ajusteId: string; motivo: string; verCostos: boolean }) {
    const { ajustes, consultasDeAjustes } = this.dependencias;
    const ajuste = await buscarBloqueando(this.dependencias, pedido.ajusteId);
    const documentoId = await ajustes.documentoDelAjuste(ajuste.id);
    if (ajuste.estado !== 'aprobado' || !documentoId) throw new AjusteNoAprobado();
    const porElDueno = await this.exigirQueNoSeaQuienLoRegistro(operador, ajuste);
    const anterior = await consultasDeAjustes.obtener(ajuste.id);
    const correccion = await this.leerCorreccion(ajuste, documentoId);
    const eventos = await this.anuladorDelDocumento.anularEnLaTransaccion(operador, {
      documentoId,
      motivo: pedido.motivo,
    });
    const soporte = await soporteAlAnularCorreccion(this.dependencias, operador, {
      ...correccion,
      verCostos: pedido.verCostos,
    });
    await this.dejarAnulado(operador, { ajusteId: ajuste.id, motivo: pedido.motivo, anterior, porElDueno });
    const facturado = avisosAlAnularFacturado(facturasAnotadas(correccion.lineas));
    return { eventos: [...eventos, ...soporte.eventos], avisos: [...soporte.avisos, ...facturado] };
  }

  /**
   * Lo que se necesita saber del ajuste antes de anular su documento. Toma antes el candado de los artículos (el mismo
   * que toma la anulación, después del ajuste): así el costo de sus movimientos no cambia por un recálculo simultáneo.
   */
  private async leerCorreccion({ id, fecha }: AjusteGuardado, documentoId: string) {
    const { soporteYFactura, almacen } = this.dependencias;
    const lineas = await soporteYFactura.lineas(id);
    await almacen.bloquear(lineas.map((linea) => linea.articuloId));
    return { ajusteId: id, fecha, lineas, movimientos: await almacen.movimientosDelDocumento(documentoId) };
  }
}
