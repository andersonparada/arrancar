import type { DteRecibido } from '../../servicios/dte-recibidos.api';
import { seRegistraSegunLaSat, totalConSigno } from './criterio-de-registro';
import { faltantesDeLaFila } from './datos-de-la-bandeja';

/** Lo marcado visto con el mismo criterio que «Confirmar»: lo que se registraría y por cuánto. */
export interface ResumenDeLaBarra {
  marcados: number;
  registrables: number;
  noSeRegistran: number;
  /** Con signo: las notas de crédito restan y las de débito suman. */
  total: string;
  /** Registrables que vienen en otra moneda: su total no se suma con el de quetzales (se convierte al registrar). */
  enOtraMoneda: number;
  /** Pendientes a las que todavía les falta completar algo antes de confirmar. */
  conFaltantes: number;
}

const esEnOtraMoneda = ({ moneda }: DteRecibido): boolean => !!moneda && moneda !== 'GTQ';

export function resumenDeLaBarra(filas: readonly DteRecibido[]): ResumenDeLaBarra {
  const registrables = filas.filter(({ estadoSat }) => seRegistraSegunLaSat(estadoSat));
  return {
    marcados: filas.length,
    registrables: registrables.length,
    noSeRegistran: filas.length - registrables.length,
    total: totalConSigno(registrables.filter((fila) => !esEnOtraMoneda(fila))),
    enOtraMoneda: registrables.filter(esEnOtraMoneda).length,
    conFaltantes: filas.filter((fila) => faltantesDeLaFila(fila).length > 0).length,
  };
}

const plural = (cantidad: number, singular: string, pluralDe: string): string =>
  `${cantidad} ${cantidad === 1 ? singular : pluralDe}`;

/** Las partes de la frase de la barra; el monto lo pone la barra con el formato de la empresa. */
export interface FraseDeLaBarra {
  marcados: string;
  /** «se registrarán 15 por»; vacío si ninguno se registra. */
  seRegistran: string;
  conMonto: boolean;
  noSeRegistran: string;
  /** «2 vienen en otra moneda»: no entran en el monto; se convierten a quetzales al registrar. */
  enOtraMoneda: string;
}

/** «se registrarán 15 por»; sin «por» si ningún monto se puede sumar (todo viene en otra moneda). */
function frasePorRegistrar({ registrables, enOtraMoneda }: ResumenDeLaBarra): string {
  if (!registrables) return '';
  const verbo = registrables === 1 ? 'registrará' : 'registrarán';
  return `se ${verbo} ${registrables}${registrables > enOtraMoneda ? ' por' : ''}`;
}

/** «17 marcados: se registrarán 15 por Q 9,524.06 (2 no se registran)». */
export function fraseDeLaBarra(resumen: ResumenDeLaBarra): FraseDeLaBarra {
  const { marcados, registrables, noSeRegistran, enOtraMoneda } = resumen;
  const sinRegistro = noSeRegistran
    ? ` (${noSeRegistran} ${noSeRegistran === 1 ? 'no se registra' : 'no se registran'})`
    : '';
  return {
    marcados: plural(marcados, 'marcado', 'marcados'),
    seRegistran: frasePorRegistrar(resumen),
    conMonto: registrables > enOtraMoneda,
    noSeRegistran: registrables ? sinRegistro : ' (ninguno se puede registrar)',
    enOtraMoneda: enOtraMoneda ? `${plural(enOtraMoneda, 'viene', 'vienen')} en otra moneda` : '',
  };
}
