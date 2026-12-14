import type { DatosDeReparto, PropuestaDeReparto } from '../../servicios/repartos.api';
import { centavosDe } from '../asignaciones/edicion-de-asignacion';

/** Lo escrito en la ventana de repartir. `mes` va como lo da el campo de mes («2026-11»). */
export interface EdicionDeReparto {
  abierta: boolean;
  localidadId: string | null;
  mes: string;
  rubroId: string | null;
  deCierre: boolean;
  /** Lo que el usuario quiere para cada ciclo; se llena con la propuesta y se puede corregir. */
  montos: Record<string, string>;
}

export const REPARTO_CERRADO: EdicionDeReparto = {
  abierta: false,
  localidadId: null,
  mes: '',
  rubroId: null,
  deCierre: false,
  montos: {},
};

const comoTexto = (centavos: number): string => (centavos / 100).toFixed(2);

/** El mes que se ofrece de entrada: el actual («2026-11»). */
export const mesDeHoy = (hoy: Date = new Date()): string =>
  `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;

/** El primer día del mes que pide la API; `null` si lo escrito no es un mes. */
export const primerDiaDelMes = (mes: string): string | null =>
  /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) ? `${mes}-01` : null;

/** Un reparto nuevo: este mes, y la localidad y el rubro de la vez anterior si los hay. */
export function repartoNuevo(localidadId: string | null, rubroId: string | null): EdicionDeReparto {
  return { ...REPARTO_CERRADO, abierta: true, mes: mesDeHoy(), localidadId, rubroId };
}

/** Lo que propone el servidor para cada ciclo, para que el usuario lo corrija si quiere. */
export function montosDeLaPropuesta(propuesta: PropuestaDeReparto | null): Record<string, string> {
  return Object.fromEntries((propuesta?.lineas ?? []).map((linea) => [linea.cicloId, linea.monto]));
}

/** Los centavos de cada ciclo; `null` si alguno no es un monto válido. */
function centavosPorCiclo(montos: Record<string, string>): number[] | null {
  const centavos = Object.values(montos).map(centavosDe);
  return centavos.some((valor) => valor === null) ? null : (centavos as number[]);
}

/** ¿El usuario cambió algún monto que propuso el servidor? Entonces el reparto es manual. */
export function hayCorreccion(propuesta: PropuestaDeReparto | null, montos: Record<string, string>): boolean {
  if (!propuesta) return false;
  return propuesta.lineas.some((linea) => centavosDe(montos[linea.cicloId] ?? '') !== centavosDe(linea.monto));
}

/** Lo que quedaría sin absorber (a gasto) con estos montos, como texto; `null` si no se puede calcular. */
export function noAbsorbidoCon(propuesta: PropuestaDeReparto | null, montos: Record<string, string>): string | null {
  const total = propuesta ? centavosDe(propuesta.monto) : null;
  const centavos = centavosPorCiclo(montos);
  if (total === null || centavos === null) return null;
  return comoTexto(total - centavos.reduce((suma, valor) => suma + valor, 0));
}

/** Qué falta para poder repartir, dicho con palabras; `null` si ya se puede. */
export function faltaParaRepartir(edicion: EdicionDeReparto, propuesta: PropuestaDeReparto | null): string | null {
  if (!edicion.localidadId) return 'Elija la localidad.';
  if (!primerDiaDelMes(edicion.mes)) return 'Elija el mes.';
  if (!edicion.rubroId) return 'Elija el rubro al que se cargará el costo en los ciclos.';
  if (!propuesta) return 'Calculando la propuesta…';
  if (!(Number(propuesta.monto) > 0)) return 'La bolsa común de esa localidad no tiene saldo para repartir en ese mes.';
  const sinAbsorber = noAbsorbidoCon(propuesta, edicion.montos);
  if (sinAbsorber === null) return 'Revise los montos de los ciclos: escriba solo números, con hasta dos decimales.';
  if (Number(sinAbsorber) < 0) return 'Los ciclos suman más que el saldo de la bolsa. Baje alguno de los montos.';
  return null;
}

/** Lo que se manda: sin correcciones el servidor reparte solo; con ellas van los montos de cada ciclo (el que queda en 0 se deja fuera). */
export function datosDeReparto(edicion: EdicionDeReparto, propuesta: PropuestaDeReparto): DatosDeReparto {
  const manual = hayCorreccion(propuesta, edicion.montos);
  return {
    localidadId: edicion.localidadId ?? '',
    mes: primerDiaDelMes(edicion.mes) ?? '',
    rubroId: edicion.rubroId ?? '',
    monto: manual ? propuesta.monto : null,
    deCierre: edicion.deCierre,
    lineas: manual
      ? propuesta.lineas
          .map(({ cicloId }) => ({ cicloId, monto: (edicion.montos[cicloId] ?? '0').trim() }))
          .filter(({ monto }) => centavosDe(monto) !== 0)
      : null,
  };
}
