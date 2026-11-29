import { opcionesDe, type Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type { ConsultasCuentas } from '../aplicacion/puertos/consultas-cuentas.js';
import type { ConsultasDeTercerosPorNit } from '../aplicacion/puertos/puertos-de-apertura.js';

type Opciones = Extract<Columna, { tipo: 'referencia' }>['opciones'];

/** Una columna que se llena con el id de lo elegido y se escribe en Excel por su código o NIT. */
const referencia = (
  base: { clave: string; titulo: string; requerido: boolean },
  campoDeNombre: string,
  opciones: Opciones,
): Columna => ({ ...base, tipo: 'referencia', campoDeNombre, opciones });

/**
 * Las columnas del Excel de la partida de apertura: una fila es una línea. La cuenta va por su código y el tercero por
 * su NIT; cada fila lleva Debe o Haber, uno de los dos (lo revisa la partida al armarse).
 */
export function columnasDeLaAperturaDelContador(
  cuentas: Pick<ConsultasCuentas, 'listar'>,
  terceros: ConsultasDeTercerosPorNit,
): Columna[] {
  return [
    referencia({ clave: 'cuentaId', titulo: 'Cuenta', requerido: true }, 'cuentaCodigo', opcionesDe(cuentas, 'codigo')),
    { clave: 'debe', titulo: 'Debe', requerido: false, tipo: 'decimal' },
    { clave: 'haber', titulo: 'Haber', requerido: false, tipo: 'decimal' },
    referencia(
      { clave: 'terceroId', titulo: 'Tercero (NIT)', requerido: false },
      'terceroNit',
      opcionesDe(terceros, 'nit'),
    ),
    { clave: 'descripcion', titulo: 'Descripción', requerido: false, tipo: 'texto' },
  ];
}
