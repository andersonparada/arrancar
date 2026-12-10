import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import { TipoAnteriorSinConfirmar } from '../../../core/monedas/dominio/errores.js';
import { MONEDA_DE_LIBROS } from '../../dominio/conversion-de-moneda.js';
import type { TiposDeCambioPorPagar } from '../puertos/puertos-de-moneda.js';

/**
 * La referencia (quetzales por unidad, texto) de una fecha: `"1"` en quetzales. Es la de la fecha de una aplicación,
 * un ajuste o un reintegro (§5 del diseño de Multimoneda): si falta la publicación se usa el tipo anterior (hasta 7
 * días, lo decide el servicio del núcleo) sin pedir confirmación, porque la operación ya ocurrió.
 * @throws TipoDeCambioNoDisponible si no hay tipo utilizable.
 */
export async function tipoDeLaFecha(tipos: TiposDeCambioPorPagar, moneda: string, fecha: string): Promise<string> {
  if (moneda === MONEDA_DE_LIBROS) return '1';
  return (await tipos.vigente(moneda, fecha)).referencia;
}

/**
 * Como `tipoDeLaFecha`, pero si falta la publicación de la fecha y se usaría un tipo anterior (hasta 7 días), quien opera
 * debe confirmarlo (U-2 del dictamen de Multimoneda): el ajuste de saldo y la aplicación manual de una nota son decisiones
 * de una persona, a diferencia de las contraseñas y las aplicaciones automáticas, que salen en «por revisar». La empresa
 * puede dejar de pedirlo (`cuentas-por-pagar.tipos_de_cambio.pedir_confirmacion_del_tipo_anterior`).
 * @throws TipoAnteriorSinConfirmar si se usaría el tipo anterior y no se confirmó; TipoDeCambioNoDisponible si no hay tipo.
 */
export async function tipoConfirmadoDeLaFecha(
  tipos: TiposDeCambioPorPagar,
  { moneda, fecha, contexto }: { moneda: string; fecha: string; contexto: ContextoEmpresa },
  confirmarTipoAnterior: boolean | undefined,
): Promise<string> {
  if (moneda === MONEDA_DE_LIBROS) return '1';
  const vigente = await tipos.vigente(moneda, fecha);
  const pideConfirmar = vigente.motivoDelAnterior === 'falta_publicacion' && !confirmarTipoAnterior;
  if (pideConfirmar && (await tipos.pideConfirmarElTipoAnterior(contexto))) {
    throw new TipoAnteriorSinConfirmar(moneda, fecha, vigente.fechaDelTipo);
  }
  return vigente.referencia;
}
