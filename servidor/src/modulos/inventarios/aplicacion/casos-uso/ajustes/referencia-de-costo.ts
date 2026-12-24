import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { hayCostoDeReferencia } from '../../../dominio/costo-del-sobrante.js';
import type { LineaDeAjusteEscrita } from '../../../dominio/ajuste.js';
import { metodoDelDia } from '../../kardex/metodo-de-la-empresa.js';
import type { DependenciasDeAjustes } from './dependencias-de-ajustes.js';

export interface PedidoDeReferencia {
  articuloId: string;
  fecha: string;
}

/**
 * Si un sobrante de ese artículo y esa fecha ya tiene costo de referencia (V-5). Solo lee: no fija el método de la
 * empresa.
 */
export class ReferenciaDeCosto {
  constructor(private readonly dependencias: DependenciasDeAjustes) {}

  async hay(operador: Operador, { articuloId, fecha }: PedidoDeReferencia): Promise<boolean> {
    const { metodos, metodoInicial, almacen, correcciones } = this.dependencias;
    const metodo = metodoDelDia(await metodos.listar(), fecha)?.metodo ?? (await metodoInicial.paraEmpresa(operador));
    return hayCostoDeReferencia({
      metodo,
      fecha,
      movimientos: await almacen.movimientosVigentes(articuloId),
      entradas: await correcciones.entradasDelArticulo(articuloId),
    });
  }

  /** El costo escrito a un sobrante que ya tiene referencia no se guarda: al aprobar se ignoraría. */
  async sinElCostoQueSeIgnora(
    operador: Operador,
    pedido: { lineas: readonly LineaDeAjusteEscrita[]; fecha: string },
  ): Promise<LineaDeAjusteEscrita[]> {
    const limpias: LineaDeAjusteEscrita[] = [];
    for (const linea of pedido.lineas) {
      const sobra =
        linea.causa === 'sobrante' &&
        linea.costoManual !== null &&
        (await this.hay(operador, { articuloId: linea.articuloId, fecha: pedido.fecha }));
      limpias.push(sobra ? { ...linea, costoManual: null } : linea);
    }
    return limpias;
  }
}

/** Lo pregunta la pantalla para no pedir un costo que no se va a usar. */
export class ConsultarReferenciaDeCosto {
  private readonly referencia: ReferenciaDeCosto;

  constructor(private readonly dependencias: DependenciasDeAjustes) {
    this.referencia = new ReferenciaDeCosto(dependencias);
  }

  async ejecutar(operador: Operador, pedido: PedidoDeReferencia): Promise<{ hayReferencia: boolean }> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => ({
      hayReferencia: await this.referencia.hay(operador, pedido),
    }));
  }
}
