import { sha256Hex } from '../hash-de-operacion';

/** El sha-256 de la autorización para anular un cobro directo: el mismo texto que calcula el servidor. */
export const hashDeAnulacionDeCobro = (cobroId: string): Promise<string> =>
  sha256Hex(['anular_cobro_directo', cobroId].join('|'));
