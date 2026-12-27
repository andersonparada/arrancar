import type { FiltrosDePorRecibir, LineaPorRecibirDto } from '../dto/por-recibir.dto.js';

/** Una línea de la bandeja tal como sale de la base: el dinero en centavos. */
export type FilaPorRecibir = Omit<
  LineaPorRecibirDto,
  'costo' | 'recibido' | 'descartado' | 'pendiente' | 'anteriorALaFechaDeInicio' | 'preguntaDeCausa'
> & {
  costoCentavos: bigint;
  recibidoCentavos: bigint;
  /** Lo descartado como resto que nunca llegó (INV-5f). */
  restoCentavos: bigint;
};

/** La bandeja «Por recibir» (§6.3): una consulta sobre el libro y el kardex, sin tabla propia. */
export interface ConsultasPorRecibir {
  listar(filtros: FiltrosDePorRecibir): Promise<FilaPorRecibir[]>;
}
