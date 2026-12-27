import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { aCentavosEnteros } from '../../../dominio/decimales.js';
import { NotaAplicadaAntesDeEmitirse } from '../../../dominio/errores-de-notas.js';
import { LineaNoRecibible } from '../../../dominio/errores-de-recepcion.js';
import {
  exigirCapacidadDeLinea,
  exigirNotaAplicable,
  exigirNotaSobreSaldos,
  exigirNotaVigente,
  type LineaDeCompra,
} from '../../../dominio/linea-de-compra.js';
import type { PlanDeDocumento } from '../../../dominio/plan-de-documento.js';
import { planDeRebajaDeFlete, type EntradaDelFlete } from '../../../dominio/rebaja-de-flete.js';
import { planDeRebaja, type EntradaParaRepartir } from '../../../dominio/rebaja.js';
import type { SobreDeLaNota, SolicitudDeRebaja } from '../../dto/por-recibir.dto.js';
import type { ArticuloParaMovimiento } from '../../puertos/catalogos-del-kardex.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';
import { deducirSobre, fletesPorRebajar } from './sobre-de-la-nota.js';

export interface RebajaPlaneada {
  plan: PlanDeDocumento;
  articulos: ReadonlyMap<string, ArticuloParaMovimiento>;
  lineasDeCompra: ReadonlyMap<string, LineaDeCompra>;
  nota: LineaDeCompra;
  sobre: SobreDeLaNota;
  /** Las líneas de la factura que la nota toca; vacías sobre el saldo inicial, que no tiene líneas. */
  lineaIds: readonly (string | null | undefined)[];
}

type Entradas =
  { de: 'factura'; entradas: readonly EntradaParaRepartir[] } | { de: 'flete'; entradas: readonly EntradaDelFlete[] };

/** Arma la rebaja de una nota: qué rebaja, con sus candados tomados, y el plan del documento. */
export class PlanificadorDeRebaja {
  constructor(private readonly dependencias: DependenciasDeRecepciones) {}

  async planear(solicitud: SolicitudDeRebaja): Promise<RebajaPlaneada> {
    const { nota, sobre } = await this.nota(solicitud);
    const { almacen, catalogos } = this.dependencias;
    await almacen.bloquear((await this.entradas(nota, sobre)).entradas.map((entrada) => entrada.articuloId));
    const entradas = await this.entradas(nota, sobre);
    const ids = [...new Set(entradas.entradas.map((entrada) => entrada.articuloId))];
    const articulos = new Map((await catalogos.articulos(ids)).map((articulo) => [articulo.id, articulo]));
    return {
      plan: this.plan(solicitud, { nota, sobre, entradas }),
      ...{ articulos, nota, sobre, lineaIds: this.lineasTocadas(sobre, entradas) },
      lineasDeCompra: new Map([[nota.lineaId, nota]]),
    };
  }

  /** La nota y lo que rebaja, con los candados de su línea y de la del flete. */
  private async nota(solicitud: SolicitudDeRebaja) {
    const { lineas } = this.dependencias;
    const { lineaId, sobre: pedido } = solicitud;
    await lineas.bloquear([lineaId, ...(pedido?.tipo === 'costo_adicional' ? [pedido.lineaId] : [])]);
    const [nota] = await lineas.buscar([lineaId]);
    if (!nota) throw new LineaNoRecibible();
    exigirNotaVigente(nota);
    const sobre = pedido ?? (await this.deducido(nota));
    this.exigirAplicable(solicitud, { nota, sobre });
    return { nota, sobre };
  }

  private async deducido(nota: LineaDeCompra): Promise<SobreDeLaNota> {
    const sobre = await deducirSobre(this.dependencias, nota);
    if (sobre.tipo === 'costo_adicional') await this.dependencias.lineas.bloquear([sobre.lineaId]);
    return sobre;
  }

  private exigirAplicable(
    { monto, fecha }: SolicitudDeRebaja,
    { nota, sobre }: { nota: LineaDeCompra; sobre: SobreDeLaNota },
  ): void {
    if (sobre.tipo === 'saldos_iniciales') exigirNotaSobreSaldos(nota);
    else exigirNotaAplicable(nota);
    if (sobre.tipo !== 'recepciones' && fecha < nota.fechaEmision) throw new NotaAplicadaAntesDeEmitirse();
    exigirCapacidadDeLinea(nota, aCentavosEnteros(monto));
  }

  private async entradas(nota: LineaDeCompra, sobre: SobreDeLaNota): Promise<Entradas> {
    const { recepciones, saldosParaNotas } = this.dependencias;
    if (sobre.tipo === 'recepciones')
      return { de: 'factura', entradas: await recepciones.entradasDeLaFactura(nota.documentoAfectadoId!) };
    if (sobre.tipo === 'costo_adicional') {
      const fletes = await fletesPorRebajar(this.dependencias, nota);
      const flete = fletes.find(({ lineaId }) => lineaId === sobre.lineaId);
      if (!flete)
        throw new LineaNoRecibible('La nota no corrige esa factura o el flete no tiene nada repartido por rebajar.');
      return { de: 'flete', entradas: flete.entradas };
    }
    const ids = [...new Set(sobre.movimientoIds)];
    const renglones = await saldosParaNotas.renglones(ids);
    if (renglones.length !== ids.length) throw new RecursoNoEncontrado('El saldo inicial');
    return {
      de: 'factura',
      entradas: renglones.map(({ costoCentavos, ...renglon }) => ({ ...renglon, costoTotal: costoCentavos })),
    };
  }

  private plan(
    solicitud: SolicitudDeRebaja,
    { nota, sobre, entradas }: { nota: LineaDeCompra; sobre: SobreDeLaNota; entradas: Entradas },
  ): PlanDeDocumento {
    const comun = {
      fecha: solicitud.fecha,
      documentoDeCompraId: nota.documentoId,
      lineaDeCompraId: nota.lineaId,
      montoCentavos: aCentavosEnteros(solicitud.monto),
      observaciones: solicitud.observaciones,
    };
    if (entradas.de === 'factura') return planDeRebaja({ ...comun, base: solicitud.base, entradas: entradas.entradas });
    const { lineaId } = sobre as Extract<SobreDeLaNota, { tipo: 'costo_adicional' }>;
    const flete = { lineaId, documentoId: nota.documentoAfectadoId! };
    return planDeRebajaDeFlete({ ...comun, flete, entradas: entradas.entradas });
  }

  private lineasTocadas(sobre: SobreDeLaNota, entradas: Entradas): (string | null | undefined)[] {
    if (sobre.tipo === 'saldos_iniciales') return [];
    if (sobre.tipo === 'costo_adicional') return [sobre.lineaId];
    return entradas.de === 'factura' ? entradas.entradas.map(({ lineaDeCompraId }) => lineaDeCompraId) : [];
  }
}
