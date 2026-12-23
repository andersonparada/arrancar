import { sha256Hex } from '../hash-de-operacion';

/** El sha-256 de la autorización para anular un cobro directo: el mismo texto que calcula el servidor. */
export const hashDeAnulacionDeCobro = (cobroId: string): Promise<string> =>
  sha256Hex(['anular_cobro_directo', cobroId].join('|'));

export interface OperacionDeDevolucion {
  clienteId: string;
  fecha: string;
  medio: string;
  origenes: { id: string; centavos: number }[];
}

/** `devolver_saldo_directo|clienteId|fecha|total|medio|id:centavos…` con los orígenes ordenados, como el servidor. */
export function textoDeDevolucion({ clienteId, fecha, medio, origenes }: OperacionDeDevolucion): string {
  const total = origenes.reduce((suma, { centavos }) => suma + centavos, 0);
  const partes = origenes.map(({ id, centavos }) => `${id}:${centavos}`).sort();
  return ['devolver_saldo_directo', clienteId, fecha, total, medio, ...partes].join('|');
}

export const hashDeDevolucion = (operacion: OperacionDeDevolucion): Promise<string> =>
  sha256Hex(textoDeDevolucion(operacion));
