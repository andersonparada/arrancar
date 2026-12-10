import { TerceroNoEsPersona, TrabajadorInvalido } from '../../../dominio/errores-de-trabajador.js';
import type { ContextoDelTercero } from '../../../dominio/datos-de-trabajador.js';
import { exigirMayorDeEdad } from '../../../dominio/reglas-de-trabajador.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { SinIgssNoPermitido } from '../../../dominio/errores-de-trabajador.js';
import type { TerceroParaTrabajador } from '../../puertos/puertos-de-la-ficha.js';
import type { DependenciasDeTrabajadores } from './dependencias-de-trabajadores.js';

/** La persona debe ser individual y estar activa en Terceros. @throws TerceroNoEsPersona o TrabajadorInvalido. */
export function exigirPersonaActiva(tercero: TerceroParaTrabajador): void {
  if (!tercero.esIndividual) throw new TerceroNoEsPersona();
  if (!tercero.activo) throw new TrabajadorInvalido('La persona está inactiva en Terceros: reactívela primero.');
}

/** Lo que el dominio necesita saber del tercero. */
export const contextoDelTercero = (tercero: TerceroParaTrabajador): ContextoDelTercero => ({
  tieneDpi: tercero.tieneDpi,
});

/**
 * Revisa lo que depende de datos de otros lados: el municipio existe, la persona tendrá 18 años al empezar la relación
 * y la empresa admite que no esté afiliada.
 */
export async function revisarFichaNueva(
  dependencias: Pick<DependenciasDeTrabajadores, 'consultas' | 'politica'>,
  operador: Operador,
  datos: {
    vecindad: { departamentoCodigo: string; municipioCodigo: string };
    fechaDeNacimiento: string | null;
    fechaDeInicio: string;
    afiliadoIgss: boolean;
  },
): Promise<void> {
  const { consultas, politica } = dependencias;
  const { departamentoCodigo, municipioCodigo } = datos.vecindad;
  if (!(await consultas.existeMunicipio(departamentoCodigo, municipioCodigo))) {
    throw new TrabajadorInvalido('El municipio de vecindad no existe.');
  }
  exigirMayorDeEdad(datos.fechaDeNacimiento, datos.fechaDeInicio);
  if (!datos.afiliadoIgss && !(await politica.permitirSinIgss(operador))) throw new SinIgssNoPermitido();
}
