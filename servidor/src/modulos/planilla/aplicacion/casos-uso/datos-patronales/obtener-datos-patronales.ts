import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { avisosDeInscripcion, avisosDeIrtra, type AvisoDeEmpresa } from '../../../dominio/avisos-patronales.js';
import { DATOS_PATRONALES_POR_OMISION, type DatosPatronales } from '../../../dominio/datos-patronales.js';
import type { AvisoDeReservaDeIndemnizacion } from '../../aviso-de-reserva-de-indemnizacion.js';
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
  reserva: Pick<AvisoDeReservaDeIndemnizacion, 'avisos'>;
}

/**
 * Los datos como los ve la pantalla: con sus avisos y marcando si ya se registraron. Sin trabajadores activos no hay
 * quién afiliar y no se avisa de la inscripción (por omisión se avisa, como en la auditoría).
 */
export function dtoDeDatosPatronales(
  datos: DatosPatronales | null,
  hayTrabajadores = true,
  otrosAvisos: AvisoDeEmpresa[] = [],
): DatosPatronalesDto {
  const vigentes = datos ?? DATOS_PATRONALES_POR_OMISION;
  const deInscripcion = hayTrabajadores ? avisosDeInscripcion(vigentes.estadoDeInscripcion) : [];
  const avisos = [...deInscripcion, ...avisosDeIrtra(vigentes), ...otrosAvisos];
  return { ...vigentes, registrados: datos !== null, avisos };
}

/** Los datos patronales de la empresa; si aún no los registró, los valores por omisión (sin inscripción). */
export class ObtenerDatosPatronales {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<DatosPatronalesDto> {
    const { unidadDeTrabajo, repositorio, trabajadores, reserva } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      dtoDeDatosPatronales(
        await repositorio.obtener(),
        await trabajadores.hayActivos(),
        await reserva.avisos(operador),
      ),
    );
  }
}
