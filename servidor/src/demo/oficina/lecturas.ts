/** Lo que se lee de Contabilidad para comprobar una empresa. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { ClienteDeDemo } from '../cliente.js';
import { codigoDe } from './nomenclatura.js';

interface FilaDelBalance {
  codigo: string;
  saldoFinal: { deudor: string; acreedor: string };
}

export interface Balance {
  cuadra: boolean;
  /** El saldo con signo (deudor positivo) de una cuenta, por su nombre. */
  saldo: (cuenta: string) => number;
}

export async function balanceAl(cliente: ClienteDeDemo, hasta: string): Promise<Balance> {
  const ruta = `/api/contabilidad/reportes/balance-de-comprobacion?hasta=${hasta}`;
  const { filas, cuadra } = await cliente.get<{ filas: FilaDelBalance[]; cuadra: boolean }>(ruta);
  return {
    cuadra,
    saldo: (cuenta) => {
      const fila = filas.find(({ codigo }) => codigo === codigoDe(cuenta));
      return fila ? aCentavos(fila.saldoFinal.deudor) - aCentavos(fila.saldoFinal.acreedor) : 0;
    },
  };
}

export interface Cuadraturas {
  cuadra: boolean;
  comparadas: { cuenta: string; auxiliares: string; mayor: string }[];
  diferencias: { cuenta: string; diferencia: string }[];
  sinEnlace: { rol: string; monto: string }[];
  pendientes: { modulo: string; mensaje: string }[];
}

export const cuadraturasAl = (cliente: ClienteDeDemo, corte: string): Promise<Cuadraturas> =>
  cliente.get<Cuadraturas>(`/api/contabilidad/reportes/cuadraturas?corte=${corte}`);

interface Utilidad {
  clave: string;
  actual: string;
}

/** La utilidad neta del rango, como la muestra el estado de resultados. En centavos. */
export async function utilidadNeta(cliente: ClienteDeDemo, desde: string, hasta: string): Promise<number> {
  const ruta = `/api/contabilidad/reportes/estado-de-resultados?desde=${desde}&hasta=${hasta}`;
  const { utilidades } = await cliente.get<{ utilidades: Utilidad[] }>(ruta);
  return aCentavos(utilidades.find(({ clave }) => clave === 'utilidad_neta')!.actual);
}
