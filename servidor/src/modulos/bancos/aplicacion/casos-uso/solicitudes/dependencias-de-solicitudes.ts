import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ConceptosDeMovimientos } from '../../conceptos-de-movimientos.js';
import type { PuertaDeAprobacion } from '../../puerta-de-aprobacion.js';
import type { ConsultasMovimientos } from '../../puertos/consultas-movimientos.js';
import type { ConsultasDeAprobadores } from '../../puertos/consultas-de-aprobadores.js';
import type { ModulosDeOrigen } from '../../puertos/modulos-de-origen.js';
import type { ConsultasDeSolicitudes, RepositorioDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';
import type { RepositorioChequeras } from '../../puertos/repositorio-chequeras.js';
import type { ReglasDeLaCuenta } from '../../reglas-de-la-cuenta.js';
import type { TerceroDelMovimiento } from '../../tercero-del-movimiento.js';

/** Lo que usan los casos de uso de las solicitudes de aprobación. */
export interface DependenciasDeSolicitudes {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeSolicitudes;
  consultas: ConsultasDeSolicitudes;
  repositorioChequeras: RepositorioChequeras;
  consultasMovimientos: ConsultasMovimientos;
  conceptos: ConceptosDeMovimientos;
  modulosDeOrigen: ModulosDeOrigen;
  reglas: ReglasDeLaCuenta;
  correlativos: Correlativos;
  aprobaciones: PuertaDeAprobacion;
  /** Para el aviso de que no hay quien apruebe (A-9). */
  aprobadores: ConsultasDeAprobadores;
  /** Revisa que el tercero del pago sea de la cuenta y esté activo (CT-TER-B). */
  terceros: TerceroDelMovimiento;
}
