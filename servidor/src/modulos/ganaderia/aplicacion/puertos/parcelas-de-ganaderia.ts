import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Cómo es el potrero en una fecha, para ubicar un animal en él. */
export interface PotreroEnFecha {
  localidadId: string;
  nombre: string;
  activa: boolean;
  superficieUtilM2: string | null;
  /** El uso que regía ese día (`pastoreo`, `cultivo`…); nulo si no tenía ninguno. */
  uso: string | null;
}

/** Lo que Ganadería le pregunta a Parcelas (por el mediador, dentro de la transacción de quien pregunta). */
export interface ParcelasDeGanaderia {
  /** @throws RecursoNoEncontrado si la parcela no existe o el operador no ve su finca. */
  potreroEnFecha(operador: Operador, parcelaId: string, fecha: string): Promise<PotreroEnFecha>;
}
