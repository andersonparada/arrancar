import { deterioroPosible, type BaseDelDeterioro } from '../../dominio/deterioro-posible.js';
import type { FilaDeReporte } from '../dto/reporte.dto.js';

/** Lo que el reporte aclara siempre sobre el deterioro posible. */
export const LEYENDA_DEL_DETERIORO =
  'Deterioro posible: lo gastado más lo que falta por gastar del presupuesto, contra el valor neto de lo que se espera cosechar del producto principal (sin coproductos). Es un aviso, no una partida contable: Cultivos no ajusta, y fiscalmente la pérdida no es deducible hasta que se realiza.';

const texto = (celda: FilaDeReporte[string] | undefined): string =>
  celda === null || celda === undefined ? '' : String(celda);

/** Los códigos de ciclo de una lista, para las notas. */
const lista = (ciclos: string[]): string => ciclos.join(', ');

/** Lo que la consulta trajo de una fila, en la forma que pide el dominio. */
function baseDe(fila: FilaDeReporte): BaseDelDeterioro {
  const valorNeto = texto(fila.valorNeto);
  return {
    gastado: texto(fila.gastado) || '0.00',
    presupuestoTotal: texto(fila.presupuestoTotal) || '0.00',
    presupuestoPosterior: texto(fila.presupuestoPosterior) || '0.00',
    valorNeto: valorNeto === '' ? null : valorNeto,
  };
}

/**
 * Calcula «Deterioro posible» de cada fila con lo que la consulta trajo (`gastado`, `presupuestoTotal`,
 * `presupuestoPosterior`, `valorNeto`) y arma las notas: la leyenda, los ciclos sin presupuesto (solo lo gastado) y los
 * que no tienen producción esperada o precio (`sin_precio_para_valor_neto`).
 */
export function conDeterioro(filas: FilaDeReporte[]): { filas: FilaDeReporte[]; notas: string[] } {
  const soloGastado: string[] = [];
  const sinValorNeto: string[] = [];
  const conMonto = filas.map((fila) => {
    const resultado = deterioroPosible(baseDe(fila));
    if (resultado.soloGastado) soloGastado.push(texto(fila.ciclo));
    if (resultado.sinValorNeto) sinValorNeto.push(texto(fila.ciclo));
    return { ...fila, deterioroPosible: resultado.monto };
  });
  const notas = [
    LEYENDA_DEL_DETERIORO,
    ...(soloGastado.length > 0 ? [`Sin presupuesto: solo lo gastado (${lista(soloGastado)}).`] : []),
    ...(sinValorNeto.length > 0
      ? [
          `Sin precio para revisar el valor neto (sin_precio_para_valor_neto), o sin producción esperada: ${lista(sinValorNeto)}.`,
        ]
      : []),
  ];
  return { filas: conMonto, notas };
}
