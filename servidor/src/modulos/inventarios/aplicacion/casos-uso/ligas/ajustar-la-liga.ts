import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { planDeCostoAdicional } from '../../../dominio/costo-adicional.js';
import type { TramoLigado } from '../../../dominio/liga-de-factura.js';
import type { LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import type { PlanDeDocumento } from '../../../dominio/plan-de-documento.js';
import { planDeRebaja, type EntradaParaRepartir } from '../../../dominio/rebaja.js';
import { EmisorDeCostos } from '../../kardex/emisor-de-costos.js';
import { eventoDeCostoAjustado } from '../../kardex/eventos-de-recepciones.js';
import { RegistradorDeDocumento } from '../../kardex/registrador-de-documento.js';
import type { RenglonDeLiga } from '../../puertos/ligas-por-facturar.js';
import type { DependenciasDeLigas } from './dependencias.js';
import { repartoDelAjuste } from './reparto-del-ajuste.js';

export interface AjusteDeLaLiga {
  tramos: readonly TramoLigado[];
  lineas: ReadonlyMap<string, LineaDeCompra>;
  entradas: ReadonlyMap<string, EntradaParaRepartir>;
  documentoDeCompraId: string;
  fecha: string;
  observaciones: string;
}

export interface AjusteRegistrado {
  renglones: RenglonDeLiga[];
  /** Centavos con signo: lo que subió o bajó en bodega y en lo que ya había salido. */
  enBodega: bigint;
  yaSalido: bigint;
}

/** El costo adicional si la factura cobra más, o la rebaja si cobra menos, de un solo tramo. */
function planDelAjuste(datos: AjusteDeLaLiga, tramo: TramoLigado): PlanDeDocumento {
  const entrada = datos.entradas.get(tramo.movimientoId)!;
  const diferencia = tramo.costoFacturado - tramo.costoRecibido;
  const { fecha, documentoDeCompraId, observaciones } = datos;
  const comunes = { fecha, observaciones };
  if (diferencia < 0n) {
    const sobre = { documentoDeCompraId, lineaDeCompraId: tramo.lineaId, montoCentavos: -diferencia };
    return planDeRebaja({ ...comunes, ...sobre, base: 'valor', entradas: [entrada] });
  }
  return planDeCostoAdicional({
    ...comunes,
    origen: { tipo: 'linea', documentoDeCompraId, lineaDeCompraId: tramo.lineaId },
    montoCentavos: diferencia,
    base: 'manual',
    entradas: [{ entrada: { ...entrada, pesoKgPorUnidadBase: null, articuloNombre: '' }, parteManual: diferencia }],
  });
}

/**
 * La diferencia entre lo estimado y lo facturado, tramo por tramo: el motor la reparte entre lo que sigue en bodega y
 * lo que ya salió, igual que un flete o una rebaja, y publica `costo_ajustado` contra el puente.
 */
export class AjustadorDeLaLiga {
  private readonly registrador: RegistradorDeDocumento;

  constructor(private readonly dependencias: DependenciasDeLigas) {
    this.registrador = new RegistradorDeDocumento(dependencias);
  }

  async ajustar(operador: Operador, datos: AjusteDeLaLiga): Promise<AjusteRegistrado> {
    const total: AjusteRegistrado = { renglones: [], enBodega: 0n, yaSalido: 0n };
    for (const tramo of datos.tramos) {
      if (tramo.costoFacturado === tramo.costoRecibido) {
        total.renglones.push({ ...tramo, documentoDeAjusteId: null });
        continue;
      }
      const registrado = await this.registrar(operador, datos, tramo);
      total.renglones.push({ ...tramo, documentoDeAjusteId: registrado.documentoId });
      total.enBodega += registrado.enBodega;
      total.yaSalido += registrado.yaSalido;
    }
    return total;
  }

  private async registrar(operador: Operador, datos: AjusteDeLaLiga, tramo: TramoLigado) {
    const { catalogos, publicadorEventos } = this.dependencias;
    const [articulo] = await catalogos.articulos([tramo.articuloId]);
    const articulos = new Map([[tramo.articuloId, articulo!]]);
    const plan = planDelAjuste(datos, tramo);
    const { documento, movimientos, eventosDeRecalculo } = await this.registrador.registrar(operador, {
      plan,
      articulos,
    });
    const pedido = { documentoId: documento.id, fecha: documento.fecha, movimientos };
    const desglose = await new EmisorDeCostos(this.dependencias).ajuste(operador, pedido);
    const hecho = { empresaId: operador.empresaId, documento, movimientos, articulos, lineasDeCompra: datos.lineas };
    await publicadorEventos.publicar([eventoDeCostoAjustado(hecho, desglose), ...eventosDeRecalculo]);
    const reparto = repartoDelAjuste({ repartos: desglose.repartos, eventosDeRecalculo });
    return { documentoId: documento.id, ...reparto };
  }
}
