import type { NumeroAsignado } from '../../../core/compartido/aplicacion/correlativos.js';
import type { Castigo, CastigoNuevo, ClaseDelCargo, Recuperacion, RecuperacionNueva } from '../../dominio/castigo.js';
import type { AnulacionConMotivo } from './puertos-de-saldo-a-favor.js';

export interface RepositorioDeCastigos {
  agregar(nuevo: CastigoNuevo): Promise<Castigo>;
  buscar(id: string): Promise<Castigo | null>;
  /** Con la fila bloqueada para este caso de uso. */
  bloquear(id: string): Promise<Castigo | null>;
  anular(id: string, anulacion: AnulacionConMotivo): Promise<void>;
  ponerArchivo(id: string, archivoId: string): Promise<void>;
  /** Las recuperaciones de esos castigos, también las anuladas, en el orden en que se registraron. */
  recuperaciones(castigoIds: readonly string[]): Promise<Recuperacion[]>;
  /** Las fechas de las recuperaciones vigentes de todos los castigos del cargo. */
  fechasDeRecuperacionDelCargo(cargoId: string): Promise<string[]>;
  buscarRecuperacion(id: string): Promise<Recuperacion | null>;
  agregarRecuperacion(nueva: RecuperacionNueva): Promise<Recuperacion>;
  anularRecuperacion(id: string, anulacion: AnulacionConMotivo): Promise<void>;
}

/** Un castigo con lo que se lee de otras tablas. */
export interface CastigoLeido extends Castigo {
  clienteNombre: string;
  serie: string | null;
  numeroDelDocumento: string;
  clase: ClaseDelCargo;
  motivoDeAnulacion: string | null;
}

export interface FiltroDeCastigos {
  clienteId?: string | undefined;
  cargoId?: string | undefined;
  estado?: 'vigente' | 'anulado' | undefined;
}

export interface ConsultasDeCastigos {
  listar(
    filtro: FiltroDeCastigos,
    paginacion: { pagina: number; limite: number },
  ): Promise<{ filas: CastigoLeido[]; total: number }>;
  buscar(id: string): Promise<CastigoLeido | null>;
}

export interface NumeradorDeCastigos {
  siguiente(fecha: string): Promise<NumeroAsignado>;
}

/** Lo de la empresa que dice qué efecto fiscal puede tener un castigo. */
export interface EmpresaDelCastigo {
  /** El régimen de ISR del mes de la fecha; `sin_datos` si la empresa no lo registró. */
  regimenIsr(empresaId: string, fecha: string): Promise<string>;
  estaInscrita(empresaId: string): Promise<boolean>;
}
