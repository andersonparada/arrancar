import { z } from 'zod';
import { decimalOpcional, idObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

/** Un monto que puede faltar (o venir vacío en Excel): vale cero. */
const monto = () => decimalOpcional(2).transform((valor) => valor ?? '0.00');

/** Los montos y las cantidades que se escriben de un saldo inicial; las reglas de negocio las revisa el dominio. */
const datosDelSaldo = {
  ordinarioDesdeDic: monto(),
  ordinarioDesdeJul: monto(),
  promedioUltimos6Meses: monto(),
  diasDeVacacionesPendientes: monto(),
  provisionAguinaldo: monto(),
  provisionBono14: monto(),
  provisionVacaciones: monto(),
  provisionIndemnizacion: monto(),
  isrRetenidoEnElAnio: monto(),
  aguinaldoPagadoDelPeriodo: monto(),
  bono14PagadoDelPeriodo: monto(),
  promedioDiarioDeVacaciones: monto(),
  aguinaldoPendientePeriodoAnterior: monto(),
  bono14PendientePeriodoAnterior: monto(),
};

/** Cargar el saldo inicial de una persona: la relación laboral la deduce el sistema. */
export const esquemaSaldoInicial = z.object({ trabajadorId: idObligatorio(), ...datosDelSaldo });

/** Corregir los montos de un saldo ya cargado. */
export const esquemaCorreccionDeSaldoInicial = z.object(datosDelSaldo);

export const esquemaParamsSaldoInicial = z.object({ saldoId: z.uuid() });

export type SaldoInicialSolicitado = z.infer<typeof esquemaSaldoInicial>;
export type CorreccionDeSaldoInicialSolicitada = z.infer<typeof esquemaCorreccionDeSaldoInicial>;
export type ParamsSaldoInicial = z.infer<typeof esquemaParamsSaldoInicial>;
