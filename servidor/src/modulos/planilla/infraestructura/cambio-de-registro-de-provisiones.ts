import type { CambioDeVariable } from '../../core/modulos-sistema/definicion-modulo.js';
import { VigenciasDeProvisionesDrizzle } from './persistencia/repositorio-de-vigencias-de-provisiones.drizzle.js';

/**
 * Al cambiar `registrar_provisiones` guarda desde cuándo rige el valor nuevo: el día 1 del mes siguiente. Sin valor
 * guardado la variable vale su predeterminado (registrar). Cambiar a lo que ya regía no deja vigencia.
 */
export async function registrarElCambioDeProvisiones(cambio: CambioDeVariable): Promise<void> {
  const anterior = typeof cambio.valorAnterior === 'boolean' ? cambio.valorAnterior : true;
  const registrar = typeof cambio.valorNuevo === 'boolean' ? cambio.valorNuevo : true;
  if (registrar === anterior) return;
  await new VigenciasDeProvisionesDrizzle().agregarCambio({ registrar, anterior });
}
