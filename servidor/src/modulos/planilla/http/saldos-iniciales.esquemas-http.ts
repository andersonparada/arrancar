import { z } from 'zod';
import { decimalOpcional, idObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import { confirmacionesFaltantes } from '../dominio/confirmacion-de-pendientes-en-cero.js';
import { DIAS_CON_DECIMALES, sonDiasCompletos } from '../dominio/dias-suspendidos-del-saldo.js';

/** Un monto que puede faltar (o venir vacío en Excel): vale cero. */
const monto = () => decimalOpcional(2).transform((valor) => valor ?? '0.00');

/** Días que pueden quedar sin declarar: vacío es «nadie lo revisó», distinto de cero. */
const diasDeclarados = () =>
  decimalOpcional(2)
    .transform((valor) => valor ?? null)
    .refine((valor) => valor === null || sonDiasCompletos(valor), DIAS_CON_DECIMALES);

/** Los montos y las cantidades que se escriben de un saldo inicial; las reglas de negocio las revisa el dominio. */
const datosDelSaldo = {
  ordinarioDesdeDic: monto(),
  ordinarioDesdeJul: monto(),
  promedioUltimos6Meses: monto(),
  diasDeVacacionesPendientes: monto(),
  diasGozadosACuenta: decimalOpcional(2).transform((valor) => valor ?? null),
  diasSuspendidosDesdeDic: diasDeclarados(),
  diasSuspendidosDesdeJul: diasDeclarados(),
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

/** Con el pendiente del período anterior en Q0, quien guarda confirma que se pagó en su totalidad (§26.7); no se guarda. */
const confirmaciones = {
  aguinaldoPendienteEnCeroConfirmado: z.boolean().optional(),
  bono14PendienteEnCeroConfirmado: z.boolean().optional(),
};

/** Cada pendiente en cero sin confirmar es un problema de su propia columna (así lo ve también la importación de Excel). */
function exigirConfirmaciones(
  datos: z.infer<z.ZodObject<typeof datosDelSaldo & typeof confirmaciones>>,
  contexto: z.RefinementCtx,
): void {
  for (const { clave, nombre } of confirmacionesFaltantes(datos, datos)) {
    contexto.addIssue({
      code: 'custom',
      path: [clave],
      message: `Confirme que el pendiente del período anterior de ${nombre} es Q0.00 y se pagó en su totalidad.`,
    });
  }
}

/** Cargar el saldo inicial de una persona: la relación laboral la deduce el sistema. */
export const esquemaSaldoInicial = z
  .object({ trabajadorId: idObligatorio(), ...datosDelSaldo, ...confirmaciones })
  .superRefine(exigirConfirmaciones);

/** Corregir los montos de un saldo ya cargado. */
export const esquemaCorreccionDeSaldoInicial = z
  .object({ ...datosDelSaldo, ...confirmaciones })
  .superRefine(exigirConfirmaciones);

export const esquemaParamsSaldoInicial = z.object({ saldoId: z.uuid() });

export type SaldoInicialSolicitado = z.infer<typeof esquemaSaldoInicial>;
export type CorreccionDeSaldoInicialSolicitada = z.infer<typeof esquemaCorreccionDeSaldoInicial>;
export type ParamsSaldoInicial = z.infer<typeof esquemaParamsSaldoInicial>;
