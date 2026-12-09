import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { avisosDeInscripcion } from '../../../dominio/avisos-patronales.js';
import { DATOS_PATRONALES_POR_OMISION, type DatosPatronales } from '../../../dominio/datos-patronales.js';
import type { DatosPatronalesDto } from '../../dto/datos-patronales.dto.js';
import type { RepositorioDeDatosPatronales } from '../../puertos/repositorio-de-datos-patronales.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeDatosPatronales;
}

/** Los datos como los ve la pantalla: con sus avisos y marcando si ya se registraron. */
export function dtoDeDatosPatronales(datos: DatosPatronales | null): DatosPatronalesDto {
  const vigentes = datos ?? DATOS_PATRONALES_POR_OMISION;
  return { ...vigentes, registrados: datos !== null, avisos: avisosDeInscripcion(vigentes.estadoDeInscripcion) };
}

/** Los datos patronales de la empresa; si aún no los registró, los valores por omisión (sin inscripción). */
export class ObtenerDatosPatronales {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<DatosPatronalesDto> {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => dtoDeDatosPatronales(await repositorio.obtener()));
  }
}
