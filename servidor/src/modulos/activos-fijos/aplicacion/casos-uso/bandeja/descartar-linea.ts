import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { causaValida, conceptoDeLaSalida } from '../../../dominio/clasificacion-de-salida.js';
import { motivoDeDescarteValido, type CausaDeDescarte } from '../../../dominio/descarte.js';
import { LineaConCostos, LineaNoCapitalizable } from '../../../dominio/errores-de-costo.js';
import { exigirCapitalizable } from '../../../dominio/linea-capitalizable.js';
import type { DescarteDto } from '../../dto/bandeja.dto.js';
import type { LineaConReferencia } from '../../puertos/lineas-del-libro.js';
import type { ClasificacionDeDescarte } from '../../puertos/repositorio-descartes.js';
import type { DependenciasDeBandeja } from './dependencias-de-bandeja.js';
import { eventoDeDescarte } from './eventos-de-salidas.js';
import { exigirConceptoOfrecido, situacionDe } from './situacion-de-salida.js';

/** R-3: el pago de la compra ya se clasificó como inversión y su IVA fue a la casilla de activos fijos. */
export const AVISO_DE_DESCARTE =
  'El pago de esta factura se clasificó como Inversión y su IVA en la casilla de activos fijos; si era gasto, la marca del libro estaba mal.';

export const AVISO_DE_NOTA_DE_FACTURA_CAPITALIZADA =
  'La factura de esta nota ya está en un activo. Si la nota rebaja su precio, aplíquela al activo en lugar de descartarla.';

interface DescartePedido {
  lineaId: string;
  motivo: string;
  causa?: CausaDeDescarte | null;
  conceptoDeGastoId?: string | null;
}

/** La línea tal como queda en la auditoría: de qué documento es, qué número y cuánto costó. */
export const lineaParaAuditoria = (linea: LineaConReferencia) => ({
  lineaId: linea.lineaId,
  documento: linea.documento,
  numeroDeLinea: linea.numeroDeLinea,
  costo: deCentavos(linea.costoCentavos),
});

export class DescartarLinea {
  constructor(private readonly dependencias: DependenciasDeBandeja) {}

  /**
   * Aparta una línea de la bandeja con su motivo y lo deja en la auditoría (`descartar`). Toma el candado de la línea.
   * En una compra anterior al inicio pide la causa y, si el costo va a resultados con Contabilidad activa, el concepto
   * de gasto. Publica `linea_descartada` y avisa que la marca del libro no se corrige (R-3).
   * @throws LineaNoCapitalizable si la línea no existe, su documento está anulado o no es de activo fijo.
   * @throws LineaDescartada si ya está descartada.
   * @throws LineaConCostos si ya tiene costos vigentes (se anulan antes).
   * @throws CostoInvalido si falta el motivo.
   * @throws CausaDeDescarteRequerida, CausaDeDescarteNoAplica, ConceptoDeGastoRequerido o ConceptoDeGastoNoValido.
   */
  async ejecutar(operador: Operador, pedido: DescartePedido): Promise<DescarteDto> {
    const { unidadDeTrabajo } = this.dependencias;
    const motivo = motivoDeDescarteValido(pedido.motivo);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const linea = await this.lineaDescartable(pedido.lineaId);
      const { clasificacion, concepto } = await this.clasificar(operador, linea, pedido);
      await this.guardar(operador, { linea, motivo, clasificacion, concepto });
      return { lineaId: linea.lineaId, avisos: await this.avisos(operador, linea) };
    });
  }

  private async lineaDescartable(lineaId: string): Promise<LineaConReferencia> {
    const { costos, lineas } = this.dependencias;
    await costos.bloquearLineas([lineaId]);
    const [linea] = await lineas.buscar([lineaId]);
    if (!linea) throw new LineaNoCapitalizable('La línea no existe en el libro de compras de la empresa.');
    exigirCapitalizable(linea);
    if (linea.capitalizadoCentavos !== 0) throw new LineaConCostos();
    return linea;
  }

  private async clasificar(operador: Operador, linea: LineaConReferencia, pedido: DescartePedido) {
    const situacion = await situacionDe(this.dependencias, operador, linea);
    const causa = causaValida(situacion, pedido.causa ?? null);
    const conceptoDeGastoId = conceptoDeLaSalida(situacion, {
      causa,
      conceptoDeGastoId: pedido.conceptoDeGastoId ?? null,
    });
    const concepto = conceptoDeGastoId
      ? await exigirConceptoOfrecido(this.dependencias.conceptos, conceptoDeGastoId)
      : null;
    return { clasificacion: { causa, conceptoDeGastoId }, concepto };
  }

  private async guardar(operador: Operador, descarte: DescarteRevisado): Promise<void> {
    const { descartes, auditoria, publicadorEventos, reloj } = this.dependencias;
    const { linea, motivo, clasificacion, concepto } = descarte;
    const { empresaId } = operador;
    const { lineaId, documentoId } = linea;
    const id = Identificador.nuevo().valor;
    await descartes.agregar({ id, empresaId, lineaId, documentoId, motivo, ...clasificacion });
    await auditoria.registrar({
      recurso: 'activos-fijos.bandeja',
      registroId: lineaId,
      accion: 'descartar',
      anterior: { ...lineaParaAuditoria(linea), causa: clasificacion.causa, conceptoDeGasto: concepto },
      motivo,
    });
    const fecha = await reloj.hoy(operador);
    await publicadorEventos.publicar([eventoDeDescarte({ empresaId, descarteId: id, fecha, linea }, clasificacion)]);
  }

  private async avisos(operador: Operador, linea: LineaConReferencia): Promise<string[]> {
    const deNotaCapitalizada = linea.tipoDeDocumento === 'nota_de_credito' && linea.facturaCapitalizada;
    const avisa = deNotaCapitalizada && (await this.dependencias.preferencias.avisaNotaDeFacturaCapitalizada(operador));
    return avisa ? [AVISO_DE_DESCARTE, AVISO_DE_NOTA_DE_FACTURA_CAPITALIZADA] : [AVISO_DE_DESCARTE];
  }
}

interface DescarteRevisado {
  linea: LineaConReferencia;
  motivo: string;
  clasificacion: ClasificacionDeDescarte;
  concepto: string | null;
}
