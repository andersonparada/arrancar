import type { LineaDePartida } from '../linea-de-partida.js';
import type { FuncionDeLinea, LineaPlanificada } from './plan-de-hecho.js';

/**
 * La marca, en la descripción, de las líneas cuyo gasto un soporte puede mover. Es texto que ve el usuario y que el
 * sistema usa para reconocerlas: cambiarlo rompe el reconocimiento de lo ya escrito.
 */
export const MARCAS_DE_LINEA = {
  faltanteSinSoporte: 'Faltante sin soporte',
  faltanteConSoporte: 'Faltante con soporte',
  perdidaSinActa: 'Pérdida sin acta',
} as const;

/** Lo que una cuenta (con su centro de costo) tiene cargado por las líneas marcadas de un documento, en centavos. */
export interface CargoVigente {
  cuentaId: string;
  localidadId: string | null;
  departamentoId: string | null;
  /** El de la partida que lo cargó. */
  ejercicio: number;
  /** La de la primera partida que lo cargó. */
  fecha: string;
  funcion: FuncionDeLinea | null;
  centavos: number;
}

/** Las líneas de una partida vigente del documento. */
export interface LineasConEjercicio {
  ejercicio: number;
  fecha: string;
  lineas: readonly LineaDePartida[];
}

const claveDe = (linea: LineaDePartida, ejercicio: number) =>
  [linea.cuentaId, linea.localidadId, linea.departamentoId, ejercicio].join('|');

/**
 * El saldo por cuenta, centro de costo y ejercicio de las líneas con la marca, en las partidas vigentes del documento;
 * solo lo que sigue cargado.
 * @param partidas de la más antigua a la más nueva.
 */
export function cargadoPorElOrigen(partidas: readonly LineasConEjercicio[], marca: string): CargoVigente[] {
  const cargos = new Map<string, CargoVigente>();
  for (const { ejercicio, fecha, lineas } of partidas)
    for (const linea of lineas.filter(({ descripcion }) => descripcion === marca)) {
      const { cuentaId, localidadId, departamentoId, debe, haber, rol, llave } = linea;
      const clave = claveDe(linea, ejercicio);
      const previo = cargos.get(clave);
      const centavos = (previo?.centavos ?? 0) + debe - haber;
      const funcion = rol ? { rol, llave } : null;
      const desde = previo?.fecha ?? fecha;
      cargos.set(clave, { cuentaId, localidadId, departamentoId, ejercicio, fecha: desde, funcion, centavos });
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
  const haber = abonos.map(({ centavos, ejercicio: _ejercicio, fecha: _fecha, ...cuenta }) => ({
    ...molde,
    ...cuenta,
    haber: centavos,
  }));
  return [{ ...cargo, debe: total }, ...haber];
}
