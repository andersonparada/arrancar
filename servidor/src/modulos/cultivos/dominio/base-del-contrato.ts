import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import type { BaseDeLaCosecha } from './base-de-la-cosecha.js';
import { cosechadoDelContrato, type CosechadoDeUnContrato, type EntradaDeLaBase } from './cosechas-por-contrato.js';
import { aTexto } from './reglas-de-renta-por-cosecha.js';

/** Lo cosechado de un artículo que cuenta para un contrato, con lo necesario para explicar la cuenta. */
export interface BaseDelContrato extends CosechadoDeUnContrato {
  base: BaseDeLaCosecha;
}

/**
 * La única cuenta de lo cosechado de cada contrato, para anotar la renta, cerrar, anular una cosecha y avisar
 * (`diseno-cultivos.md`, CU-7h). El total es nulo solo si el ciclo no tiene ninguna cosecha (`hayCosechas`); con
 * cosechas de otro artículo, es cero.
 */
export function baseDelContrato(
  contrato: ContratoDeRenta,
  entrada: EntradaDeLaBase & { hayCosechas: boolean },
): BaseDelContrato {
  const resultado = cosechadoDelContrato(contrato, entrada);
  return { ...resultado, total: resultado.total ?? (entrada.hayCosechas ? aTexto(0n) : null), base: entrada.base };
}
