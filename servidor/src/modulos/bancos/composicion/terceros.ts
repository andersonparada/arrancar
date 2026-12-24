import { TerceroDelMovimiento } from '../aplicacion/tercero-del-movimiento.js';
import { TercerosDeLaCuentaDrizzle } from '../infraestructura/terceros-de-la-cuenta.drizzle.js';

export const terceroDelMovimiento = () => new TerceroDelMovimiento(new TercerosDeLaCuentaDrizzle());
