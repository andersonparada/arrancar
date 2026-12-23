import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import type { BaseDeLaCosecha } from './base-de-la-cosecha.js';
import { contratoCubre } from './cobertura-de-contrato.js';
import {
  cosechadoDelContrato,
  type CosechaDelDia,
  type CosechadoDeUnContrato,
  type EntradaDeLaBase,
} from './cosechas-por-contrato.js';
import { aTexto } from './reglas-de-renta-por-cosecha.js';
import { cantidadEnDiezmilesimas } from './renta-en-especie.js';

/** Lo cosechado de un artículo que cuenta para un contrato, con lo necesario para explicar la cuenta. */
export interface BaseDelContrato extends CosechadoDeUnContrato {
  base: BaseDeLaCosecha;
  cosechadoDelCiclo: string;
  sinParcela: string;
  /** Si el contrato cubre algunas de las parcelas del ciclo y no todas. */
  cubreSoloParte: boolean;
}

const sumar = (cosechas: readonly CosechaDelDia[]): string =>
  aTexto(cosechas.reduce((suma, cosecha) => suma + cantidadEnDiezmilesimas(cosecha.cantidad), 0n));

/**
 * La única cuenta de lo cosechado de cada contrato, para anotar la renta, cerrar, anular una cosecha y avisar
 * (`diseno-cultivos.md`, CU-7h). El total es nulo solo si el ciclo no tiene ninguna cosecha (`hayCosechas`); con
 * cosechas de otro artículo, es cero.
 */
export function baseDelContrato(
  contrato: ContratoDeRenta,
  entrada: EntradaDeLaBase & { hayCosechas: boolean },
): BaseDelContrato {
  const { cosechas, parcelas, base, hayCosechas } = entrada;
  const resultado = cosechadoDelContrato(contrato, entrada);
  const cubiertas = parcelas.filter((parcela) => contratoCubre(contrato, parcela.parcelaId)).length;
  return {
    ...resultado,
    total: resultado.total ?? (hayCosechas ? aTexto(0n) : null),
    base,
    cosechadoDelCiclo: sumar(cosechas),
    sinParcela: sumar(cosechas.filter((cosecha) => cosecha.parcelaId === null)),
    cubreSoloParte: cubiertas > 0 && cubiertas < parcelas.length,
  };
}
