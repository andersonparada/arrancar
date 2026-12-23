import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  ajustarPorNotasDeCredito,
  MOTIVO_DE_LAS_NOTAS_VIGENTES,
  type CambioPorNotaDeCredito,
} from '../../../dominio/retenciones/ajuste-por-nota-de-credito.js';
import { periodoQueBloquea } from '../../../dominio/retenciones/periodo-de-aplicacion.js';
import { RetencionAplicada, RetencionConConstancia } from '../../../dominio/retenciones/errores-de-retenciones.js';
import {
  esDeFacturaEspecial,
  NOMBRES_DE_REGLAS_DE_RETENCION,
} from '../../../dominio/retenciones/reglas-de-retencion.js';
import type { RetencionRecibida } from '../../../dominio/retenciones/retencion-recibida.js';
import type { DocumentoDeVentaFichaDto } from '../../dto/documento-de-venta.dto.js';
import { avisoDeRetencionDeUnPeriodoDeclarado } from '../../errores.js';
import { retencionADto } from '../../dto/retenciones.dto.js';
import { avisosDeLoQueVuelve, type DependenciasDeRetenciones } from './dependencias-de-retenciones.js';
import type {
  ControlDePeriodosParaVentas,
  RepositorioDeDocumentosDeVenta,
} from '../../puertos/puertos-de-documentos.js';
import type { RepositorioDeConstancias, RepositorioDeRetenciones } from '../../puertos/puertos-de-retenciones.js';

export interface DependenciasDeLasBajas {
  retenciones: RepositorioDeRetenciones;
  constancias: RepositorioDeConstancias;
  repositorio: Pick<RepositorioDeDocumentosDeVenta, 'facturaConNotas'>;
  auditoria: Auditoria;
  control: ControlDePeriodosParaVentas;
  sinCartera: DependenciasDeRetenciones['sinCartera'];
}

const vigentes = (retenciones: readonly RetencionRecibida[]) => retenciones.filter((r) => r.estado === 'vigente');

/** Una retención con constancia que no es la propia factura especial: la constancia la tiene el cliente. */
const tieneConstanciaDelCliente = (retencion: RetencionRecibida): boolean =>
  retencion.constanciaId !== null && !esDeFacturaEspecial(retencion.regla);

/**
 * Lo que pasa con las retenciones cuando el documento se anula o se elimina, y el reajuste proporcional de las de una
 * factura cuando se registra, anula o elimina una de sus notas de crédito (§7.1 paso 6, §7.2).
 */
export class RetencionesDeLasBajas {
  constructor(private readonly dependencias: DependenciasDeLasBajas) {}

  /**
   * Las retenciones del documento se anulan con él; una **con constancia** queda «por resolver» (la constancia existe y
   * el cliente la tiene que anular), con un aviso. Las de la factura especial se anulan con su constancia (el propio
   * documento). Si el documento es una nota de crédito, recalcula las retenciones de su factura.
   * @returns los avisos para el usuario.
   */
  async alAnular(operador: Operador, ficha: DocumentoDeVentaFichaDto, motivo: string): Promise<string[]> {
    const { retenciones, constancias } = this.dependencias;
    const baja = { anuladoPor: operador.usuarioId, motivo };
    const delDocumento = vigentes(await retenciones.delDocumento(ficha.id, true));
    const porResolver = delDocumento.filter(tieneConstanciaDelCliente);
    for (const retencion of delDocumento.filter((r) => !tieneConstanciaDelCliente(r))) {
      await retenciones.anular(retencion.id, baja);
    }
    const constanciasPropias = new Set(
      delDocumento.filter((r) => esDeFacturaEspecial(r.regla)).map((r) => r.constanciaId!),
    );
    for (const constanciaId of constanciasPropias) await constancias.anular(constanciaId, baja);
    const avisos = porResolver.map(
      (retencion) =>
        `La retención «${NOMBRES_DE_REGLAS_DE_RETENCION[retencion.regla]}» tiene constancia: pídale al cliente que la anule o la rectifique.`,
    );
    return [...avisos, ...(await this.reajustarSiEsNotaDeCredito(ficha))];
  }

  /**
   * Eliminar exige que ninguna retención tenga constancia del cliente ni esté descontada; las de la factura especial se
   * borran con su constancia (el propio documento). Si el documento es una nota de crédito, quien llama recalcula después
   * las de su factura con `reajustarSiEsNotaDeCredito`, cuando la nota ya no existe.
   * @throws RetencionConConstancia, RetencionAplicada.
   */
  async alEliminar(ficha: DocumentoDeVentaFichaDto): Promise<void> {
    const { retenciones, constancias } = this.dependencias;
    const delDocumento = await retenciones.delDocumento(ficha.id, true);
    if (vigentes(delDocumento).some(tieneConstanciaDelCliente)) throw new RetencionConConstancia();
    if (delDocumento.some((r) => r.descontadaEn !== null)) throw new RetencionAplicada();
    await retenciones.eliminarDelDocumento(ficha.id);
    const propias = delDocumento.filter((r) => esDeFacturaEspecial(r.regla)).map((r) => r.constanciaId!);
    await constancias.eliminarLasDelDocumento([...new Set(propias)]);
  }

  /**
   * Ajusta en proporción las retenciones de la factura con las notas de crédito que le quedan vigentes y deja la
   * auditoría `ajustar` de cada una.
   * @returns los avisos (p. ej. las que el cliente ya descontó sin constancia).
   */
  async reajustarPorNotas(facturaId: string, motivo: string): Promise<string[]> {
    const { repositorio, retenciones } = this.dependencias;
    const factura = await repositorio.facturaConNotas(facturaId, true);
    if (!factura) return [];
    const deLaFactura = await retenciones.delDocumento(facturaId, true);
    const resultado = ajustarPorNotasDeCredito(deLaFactura, {
      total: factura.total,
      notasDeCredito: factura.totalDeNotasDeCredito,
      motivo,
    });
    const avisos = [...resultado.avisos];
    const motivoDeAuditoria = factura.totalDeNotasDeCredito > 0 ? motivo : 'Se quitó el ajuste por notas de crédito';
    for (const cambio of resultado.cambios) {
      const anterior = deLaFactura.find((retencion) => retencion.id === cambio.retencionId)!;
      // Sin fecha de inicio: un documento del libro nunca es anterior a ella.
      const periodo = periodoQueBloquea(anterior, null);
      if (periodo !== null && (await this.estaDeclarado(periodo))) {
        avisos.push(avisoDeRetencionDeUnPeriodoDeclarado(periodo));
        continue;
      }
      await this.aplicar(cambio, anterior, motivoDeAuditoria);
    }
    return [...avisos, ...(await avisosDeLoQueVuelve(this.dependencias.sinCartera, facturaId))];
  }

  /** Una retención de un período ya declarado no se toca sola: queda como se declaró y se avisa (decisión por confirmar con el contador). */
  private async estaDeclarado(periodo: string): Promise<boolean> {
    return (await this.dependencias.control.estadoDe(periodo, true)).declarado;
  }

  /** Si el documento es una nota de crédito, recalcula las retenciones de su factura (se llama cuando la nota ya no cuenta). */
  async reajustarSiEsNotaDeCredito(ficha: DocumentoDeVentaFichaDto): Promise<string[]> {
    if (ficha.tipo !== 'nota_de_credito' || !ficha.documentoAfectadoId) return [];
    return this.reajustarPorNotas(ficha.documentoAfectadoId, MOTIVO_DE_LAS_NOTAS_VIGENTES);
  }

  /** Deja la auditoría `ajustar` con la retención como estaba y le pone el monto proporcional. */
  private async aplicar(cambio: CambioPorNotaDeCredito, anterior: RetencionRecibida, motivo: string): Promise<void> {
    await this.dependencias.auditoria.registrar({
      recurso: 'libro-de-ventas.retenciones',
      registroId: anterior.id,
      accion: 'ajustar',
      anterior: retencionADto(anterior),
      motivo,
    });
    await this.dependencias.retenciones.cambiarMonto(anterior.id, {
      monto: cambio.monto,
      montoPropuesto: anterior.montoPropuesto,
      montoAntesDeNotas: anterior.montoAntesDeNotas,
      motivoDelAjuste: cambio.motivoDelAjuste,
    });
  }
}
