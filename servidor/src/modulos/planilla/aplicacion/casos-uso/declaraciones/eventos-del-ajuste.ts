import { AjusteMinimoAnulado, AjusteMinimoRegistrado } from '../../../dominio/declaraciones/eventos-de-declaracion.js';
import type { DeclaracionDeIgss } from '../../../dominio/declaraciones/datos-de-declaracion.js';
import type { ParteDelAjuste } from '../../../dominio/declaraciones/repartir-el-ajuste.js';
import { ultimoDiaDelMes } from '../../../dominio/periodos-de-planilla.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';

const datosDelAjuste = (operador: Operador, declaracion: DeclaracionDeIgss, partes: ParteDelAjuste[]) => ({
  empresaId: operador.empresaId,
  declaracionId: declaracion.id,
  mes: declaracion.mes,
  fecha: ultimoDiaDelMes(declaracion.mes),
  partes,
});

/** El hecho contable del ajuste, con fecha del último día del mes declarado. */
export const ajusteRegistrado = (operador: Operador, declaracion: DeclaracionDeIgss, partes: ParteDelAjuste[]) =>
  new AjusteMinimoRegistrado(datosDelAjuste(operador, declaracion, partes));

/** La anulación del ajuste al anular la declaración. Contabilidad reversa con la fecha del ajuste, no con `fecha`. */
export const ajusteAnulado = (operador: Operador, declaracion: DeclaracionDeIgss, fecha: string) =>
  new AjusteMinimoAnulado({ ...datosDelAjuste(operador, declaracion, []), fechaDeAnulacion: fecha });
