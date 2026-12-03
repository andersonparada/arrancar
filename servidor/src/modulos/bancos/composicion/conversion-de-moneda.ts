import { ConversionDeMoneda } from '../aplicacion/conversion-de-moneda.js';
import { MonedasEnMediador, TiposDeCambioEnElNucleo } from '../infraestructura/monedas-en-mediador.js';
import { perfilDeLaCuenta } from '../infraestructura/persistencia/perfil-de-la-cuenta.drizzle.js';

/** La conversión a quetzales de los movimientos: la moneda sale de la cuenta y el tipo, del núcleo. */
export const conversionDeMoneda = () =>
  new ConversionDeMoneda({ perfiles: { perfilDe: perfilDeLaCuenta }, tiposDeCambio: new TiposDeCambioEnElNucleo() });

/** Las monedas que se pueden estrenar en una cuenta nueva (las ofrece Multimoneda). */
export const monedasDeBancos = () => new MonedasEnMediador();
