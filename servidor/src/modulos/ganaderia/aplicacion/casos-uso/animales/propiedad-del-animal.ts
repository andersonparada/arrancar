import { propiedadValida, type DatosDePropiedad } from '../../../dominio/propiedad.js';
import type { DependenciasDeAnimales } from './dependencias-de-animales.js';

/**
 * Los datos de propiedad con el nombre del propietario leído de Terceros (si se eligió un tercero, el nombre sale de
 * su registro y nunca del cuerpo de la solicitud) y validados por el dominio.
 * @throws RecursoNoEncontrado si el tercero no existe o es de otra cuenta.
 * @throws PropietarioObligatorio o PorcentajeInvalido si los datos no cuadran.
 */
export async function propiedadResuelta(
  { terceros }: Pick<DependenciasDeAnimales, 'terceros'>,
  datos: DatosDePropiedad,
): Promise<DatosDePropiedad> {
  const propietario = datos.propietarioId ? await terceros.nombreDe(datos.propietarioId) : datos.propietario;
  return propiedadValida({ ...datos, propietario });
}
