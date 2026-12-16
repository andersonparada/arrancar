import type { CambioDeVariable } from '../../core/modulos-sistema/definicion-modulo.js';
import type { VariableConVigencia } from '../aplicacion/puertos/puertos-de-provisiones.js';
import { VigenciasDeProvisionesDrizzle } from './persistencia/repositorio-de-vigencias-de-provisiones.drizzle.js';

/**
 * Guarda el cambio de una variable contable con sus valores **efectivos** de antes y de después: lo que se guardó en el
 * nivel (la empresa), o el predeterminado si no hay valor, también al restablecer. Cambiar a lo que ya regía no deja
 * vigencia.
 */
async function registrarElCambio(
  variable: VariableConVigencia,
  datos: { cambio: CambioDeVariable; predeterminado: boolean },
): Promise<void> {
  const efectivo = (valor: unknown) => (typeof valor === 'boolean' ? valor : datos.predeterminado);
  const anterior = efectivo(datos.cambio.valorAnterior);
  const registrar = efectivo(datos.cambio.valorNuevo);
  if (registrar === anterior) return;
  await new VigenciasDeProvisionesDrizzle().agregarCambio({ variable, registrar, anterior });
}

/** `registrar_provisiones` rige desde el día 1 del mes siguiente al cambio; sin valor guardado vale `true`. */
export const registrarElCambioDeProvisiones = (cambio: CambioDeVariable): Promise<void> =>
  registrarElCambio('registrar_provisiones', { cambio, predeterminado: true });

/** `separar_no_deducibles` rige desde el cambio; la fecha queda para avisar si no cae al inicio del ejercicio. */
export const registrarElCambioDeSeparacion = (cambio: CambioDeVariable): Promise<void> =>
  registrarElCambio('separar_no_deducibles', { cambio, predeterminado: false });
