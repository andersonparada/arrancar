import type { LineaDePartida } from '../linea-de-partida.js';
import type { LineaPlanificada } from './plan-de-hecho.js';

/** La marca, en la descripción, de las líneas cuyo gasto un soporte que llega después puede mover. */
export const MARCAS_DE_LINEA = {
  faltanteSinSoporte: 'Faltante sin soporte',
  perdidaSinActa: 'Pérdida sin acta',
} as const;

/** Lo que una cuenta (con su centro de costo) tiene cargado por las líneas marcadas de un documento, en centavos. */
export interface CargoVigente {
  cuentaId: string;
  localidadId: string | null;
  departamentoId: string | null;
  centavos: number;
}

/** El saldo por cuenta de las líneas con la marca, en las partidas vigentes del documento; solo lo que sigue cargado. */
export function cargadoPorElOrigen(lineas: readonly LineaDePartida[], marca: string): CargoVigente[] {
  const cargos = new Map<string, CargoVigente>();
  for (const linea of lineas.filter(({ descripcion }) => descripcion === marca)) {
    const { cuentaId, localidadId, departamentoId, debe, haber } = linea;
    const llave = [cuentaId, localidadId, departamentoId].join('|');
    const previo = cargos.get(llave)?.centavos ?? 0;
    cargos.set(llave, { cuentaId, localidadId, departamentoId, centavos: previo + debe - haber });
  }
  return [...cargos.values()].filter(({ centavos }) => centavos > 0);
}

/**
 * Cuánto abonar a cada cuenta para mover `montoCentavos` a la cuenta de destino, sin pasar de lo que cada una recibió.
 * Lo que ya está en la de destino cuenta como movido y no lleva línea.
 */
function porAbonar(
  cargos: readonly CargoVigente[],
  { montoCentavos, destino }: { montoCentavos: number; destino: string },
): CargoVigente[] {
  let resta = montoCentavos;
  const abonos = cargos.map((cargo) => {
    const centavos = Math.min(cargo.centavos, resta);
    resta -= centavos;
    return { ...cargo, centavos };
  });
  return abonos.filter(({ cuentaId, centavos }) => centavos > 0 && cuentaId !== destino);
}

/**
 * Las líneas de una reclasificación con el Haber en las cuentas que de verdad cargó el documento (cambiar un enlace solo
 * afecta lo que se contabilice después). Sin nada que mover, ninguna línea.
 * @param lineas la del Debe (destino, con el monto) y la del Haber (el molde de cada abono).
 */
export function lineasDesdeElOrigen(
  lineas: readonly LineaPlanificada[],
  { cargos, destino }: { cargos: readonly CargoVigente[]; destino: string },
): LineaPlanificada[] {
  const cargo = lineas.find(({ debe }) => debe > 0)!;
  const molde = lineas.find(({ haber }) => haber > 0)!;
  const abonos = porAbonar(cargos, { montoCentavos: cargo.debe, destino });
  const total = abonos.reduce((suma, { centavos }) => suma + centavos, 0);
  if (total === 0) return [];
  const haber = abonos.map(({ centavos, ...cuenta }) => ({ ...molde, ...cuenta, haber: centavos }));
  return [{ ...cargo, debe: total }, ...haber];
}
