import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { avisosDeInscripcion, avisosDeIrtra } from '../../../dominio/avisos-patronales.js';
import { DATOS_PATRONALES_POR_OMISION, type DatosPatronales } from '../../../dominio/datos-patronales.js';
import type { DatosPatronalesDto } from '../../dto/datos-patronales.dto.js';
import type { RepositorioDeDatosPatronales } from '../../puertos/repositorio-de-datos-patronales.js';

/** ¿La empresa tiene al menos un trabajador activo? De ello depende el aviso de empresa sin inscribir (C4, D22-19). */
export interface ConsultaDeTrabajadoresActivos {
  hayActivos(): Promise<boolean>;
}

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeDatosPatronales;
  trabajadores: ConsultaDeTrabajadoresActivos;
}

/**
 * Los datos como los ve la pantalla: con sus avisos y marcando si ya se registraron. Sin trabajadores activos no hay
 * quién afiliar y no se avisa de la inscripción (por omisión se avisa, como en la auditoría).
 */
export function dtoDeDatosPatronales(datos: DatosPatronales | null, hayTrabajadores = true): DatosPatronalesDto {
  const vigentes = datos ?? DATOS_PATRONALES_POR_OMISION;
  const deInscripcion = hayTrabajadores ? avisosDeInscripcion(vigentes.estadoDeInscripcion) : [];
  const avisos = [...deInscripcion, ...avisosDeIrtra(vigentes)];
  return { ...vigentes, registrados: datos !== null, avisos };
}

/** Los datos patronales de la empresa; si aún no los registró, los valores por omisión (sin inscripción). */
export class ObtenerDatosPatronales {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<DatosPatronalesDto> {
    const { unidadDeTrabajo, repositorio, trabajadores } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      dtoDeDatosPatronales(await repositorio.obtener(), await trabajadores.hayActivos()),
    );
  }
}
