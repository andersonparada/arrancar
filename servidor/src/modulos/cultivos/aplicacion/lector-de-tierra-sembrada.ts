import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { TierraSembrada } from '../dominio/tierra-sembrada.js';
import type { OcupacionDeParcelas, RamasDeParcelas } from './puertos/siembras.js';

/** Arma el árbol de unas parcelas con lo que los ciclos abiertos ocupan en él, con una consulta para cada cosa. */
export class LectorDeTierraSembrada {
  constructor(
    private readonly dependencias: { ramas: RamasDeParcelas; ocupacion: Pick<OcupacionDeParcelas, 'abiertasDe'> },
  ) {}

  /** Los ids de las parcelas pedidas y de sus ancestros, ordenados: el orden en que se toman sus candados. */
  async conAncestros(operador: Operador, pedido: { parcelaIds: string[]; fecha: string }): Promise<string[]> {
    const arbol = new TierraSembrada(await this.dependencias.ramas.ramaDe(operador, pedido));
    const ancestros = pedido.parcelaIds.flatMap((id) => arbol.conAncestros(id).map((nodo) => nodo.parcelaId));
    return [...new Set([...pedido.parcelaIds, ...ancestros])].sort();
  }

  /** Se lee después de tomar los candados: así ve lo que otra transacción acaba de guardar. */
  async de(operador: Operador, pedido: { parcelaIds: string[]; fecha: string }): Promise<TierraSembrada> {
    const nodos = await this.dependencias.ramas.ramaDe(operador, pedido);
    const ids = nodos.map((nodo) => nodo.parcelaId);
    return new TierraSembrada(nodos, await this.dependencias.ocupacion.abiertasDe(ids, null));
  }
}
