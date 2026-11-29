import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { revisarOperacion, type OperacionPorRevisar } from '../../dominio/operacion-por-revisar.js';
import type { PreguntasALosModulos, RangoDeFechas, TiposDelDia } from '../puertos/puertos-del-diferencial.js';

interface Dependencias {
  preguntas: PreguntasALosModulos;
  tipos: TiposDelDia;
}

export interface ListaDeOperacionesPorRevisar extends RangoDeFechas {
  operaciones: OperacionPorRevisar[];
}

/**
 * La lista «Operaciones con tipo de cambio por revisar» (§8.6): pregunta a los módulos activos sus operaciones en
 * moneda extranjera del rango y deja las que usaron un tipo anterior a su fecha o distinto del vigente hoy para ella.
 * No corrige nada.
 */
export class OperacionesPorRevisar {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(operador: Operador, rango: RangoDeFechas): Promise<ListaDeOperacionesPorRevisar> {
    const candidatas = await this.dependencias.preguntas.operaciones(operador, rango);
    const operaciones: OperacionPorRevisar[] = [];
    for (const operacion of candidatas) {
      const vigente = await this.dependencias.tipos.vigente(operacion.moneda, operacion.fecha);
      const marcada = revisarOperacion(operacion, vigente?.tipo ?? null);
      if (marcada) operaciones.push(marcada);
    }
    return { ...rango, operaciones: operaciones.sort((a, b) => a.fecha.localeCompare(b.fecha)) };
  }
}
