import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { FilaDeReporte, SeccionDeReporte } from '../dto/reporte.dto.js';
import { columna } from './definicion-de-reporte.js';
import type { Hallazgo } from './contingencia/hechos-de-contingencia.js';
import { textoDe } from './contingencia/textos-de-contingencia.js';

export const NOTA_DEL_EFECTIVO_EN_CUSTODIA = 'El efectivo en custodia no es salario pagado; concílielo con un arqueo.';

const NOTA_DE_RETIROS_PARCIAL =
  'Parcial: usted ve solo lo repartido a los recibos de su alcance; el monto del retiro y lo que falta repartir son de la empresa entera y no se muestran.';

const COLUMNAS = [
  columna('retiro', 'Retiro'),
  columna('fecha', 'Fecha', 'fecha'),
  columna('custodio', 'Custodio'),
  columna('monto', 'Monto retirado', 'dinero'),
  columna('repartido', 'Repartido a recibos', 'dinero'),
  columna('anticipos', 'Repartido a anticipos', 'dinero'),
  columna('entregado', 'Entregado (firma o huella)', 'dinero'),
  columna('sinEntregar', 'Repartido sin entregar', 'dinero'),
  columna('sinRepartir', 'Sin repartir', 'dinero'),
  columna('dias', 'Días abierto', 'entero'),
  columna('estado', 'Aviso'),
];

const centavos = (fila: FilaDeReporte, clave: string): number => aCentavos(String(fila[clave] ?? '0'));

/** Un retiro abierto «pasó el plazo» cuando lleva abierto los días de `planilla.retiros.dias_para_aviso` o más. */
export const pasoElPlazoDelRetiro = (fila: FilaDeReporte, diasParaAviso: number): boolean =>
  Number(fila['dias']) >= diasParaAviso;

/**
 * Cuadre de un retiro abierto: monto = entregado + repartido sin entregar + sin repartir. Con el alcance parcial no se
 * conoce lo que falta repartir, así que el monto y esa cifra salen vacíos.
 */
function filaDelRetiro(fila: FilaDeReporte, datos: { entera: boolean; diasParaAviso: number }): FilaDeReporte {
  const recibos = centavos(fila, 'repartido');
  const anticipos = centavos(fila, 'anticipos');
  const repartido = recibos + anticipos;
  const entregado = centavos(fila, 'entregado');
  return {
    retiro: fila['retiro'] ?? null,
    fecha: fila['fecha'] ?? null,
    custodio: fila['custodio'] ?? null,
    monto: datos.entera ? deCentavos(centavos(fila, 'monto')) : null,
    repartido: deCentavos(recibos),
    anticipos: deCentavos(anticipos),
    entregado: deCentavos(entregado),
    sinEntregar: deCentavos(repartido - entregado),
    sinRepartir: datos.entera ? deCentavos(centavos(fila, 'monto') - repartido) : null,
    dias: fila['dias'] ?? null,
    estado: pasoElPlazoDelRetiro(fila, datos.diasParaAviso) ? 'Pasó el plazo: entregue o liquide' : '',
  };
}

/**
 * La sección «Retiros de efectivo abiertos» de «Sueldos pagados y por pagar»: una fila por retiro abierto al corte. No se suma
 * a los totales del reporte: es efectivo de la empresa en custodia, no pago de salario (NIIF para las PYMES, sección 11).
 */
export function seccionDeRetirosAbiertos(
  filas: FilaDeReporte[],
  datos: { entera: boolean; diasParaAviso: number },
): SeccionDeReporte {
  return {
    clave: 'retiros-abiertos',
    titulo: 'Retiros abiertos',
    columnas: COLUMNAS,
    filas: filas.map((fila) => filaDelRetiro(fila, datos)),
    notas: [NOTA_DEL_EFECTIVO_EN_CUSTODIA, ...(datos.entera ? [] : [NOTA_DE_RETIROS_PARCIAL])],
  };
}

/** Los avisos `salario_retirado_sin_entregar`: un retiro abierto que pasó el plazo, sin cifras. */
export function hallazgosDeRetiros(filas: FilaDeReporte[], diasParaAviso: number): Hallazgo[] {
  return filas
    .filter((fila) => pasoElPlazoDelRetiro(fila, diasParaAviso))
    .map((fila) => ({
      avisos: ['salario_retirado_sin_entregar'],
      trabajador: null,
      desde: String(fila['fecha']),
      detalle: `${textoDe('salario_retirado_sin_entregar')} Retiro ${fila['retiro']}, custodio ${fila['custodio']}, abierto hace ${fila['dias']} días.`,
    }));
}
