import type { RolDeCuenta } from '../../../core/contratos/contabilidad.contratos.js';
import { claseDeLaLinea } from '../hechos/anulaciones-de-lo-recogido.js';
import { montoEnTexto } from './saldo-legible.js';

/** La corrección de algo que recogió la apertura, fechada después del corte que se revisa. */
export interface CorregidoDespues {
  /** El evento que anuló lo recogido: dice si su módulo lo olvidó en todos los cortes. */
  evento: { nombre: string; datos: object };
  /** La fecha y la glosa de la partida que lo quitó. */
  fecha: string;
  glosa: string;
  /** Debe menos Haber que mueve en cada cuenta. */
  porCuenta: ReadonlyMap<string, number>;
  /** La función de la línea en cada cuenta: reabrir un anticipo no cuenta igual el banco que lo demás. */
  rolPorCuenta: ReadonlyMap<string, RolDeCuenta>;
}

export interface ExplicacionDeLoCorregido {
  texto: string;
  motivoPropuesto: string;
}

const enTexto = (fecha: string): string => fecha.split('-').reverse().join('/');

function motivoDe(corregidos: readonly CorregidoDespues[]): string {
  const unicas = [...new Set(corregidos.map(({ fecha }) => fecha))].sort().map(enTexto);
  const corregido = corregidos.every(({ evento }) => evento.nombre.endsWith('_corregido'));
  const hecho = corregido ? 'corregido' : 'anulado';
  return unicas.length === 1
    ? `Registro anterior al inicio, ${hecho} el ${unicas[0]}; se corrigió ese día.`
    : `Registros anteriores al inicio, ${hecho}s el ${unicas.join(', ')}; se corrigieron esos días.`;
}

/**
 * Lo que explica de la diferencia de una cuenta lo que el módulo ya olvidó en todos los cortes y la contabilidad corrige
 * el día de la anulación (CT-ORI-h): el mayor del corte lo tiene todavía, así que sobra lo contrario de la corrección.
 */
export function explicacionDeLoCorregido(
  corregidos: readonly CorregidoDespues[],
  { cuentaId, diferenciaCentavos }: { cuentaId: string; diferenciaCentavos: number },
): ExplicacionDeLoCorregido | null {
  const deLaCuenta = corregidos.filter(
    ({ evento, porCuenta, rolPorCuenta }) =>
      claseDeLaLinea(evento, rolPorCuenta.get(cuentaId)) === 'retroactiva' && porCuenta.get(cuentaId),
  );
  if (deLaCuenta.length === 0) return null;
  const registros = deLaCuenta.map(
    ({ glosa, fecha, porCuenta }) =>
      `${glosa} (corregido el ${enTexto(fecha)}, ${montoEnTexto(Math.abs(porCuenta.get(cuentaId)!))})`,
  );
  const falta = diferenciaCentavos + deLaCuenta.reduce((suma, { porCuenta }) => suma + porCuenta.get(cuentaId)!, 0);
  const resto = falta === 0 ? '' : ` Falta explicar ${montoEnTexto(falta)}.`;
  return {
    texto: ` La explica lo anterior al inicio que se corrigió después: ${registros.join('; ')}.${resto}`,
    motivoPropuesto: motivoDe(deLaCuenta),
  };
}
