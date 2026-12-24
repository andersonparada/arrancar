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
  buscarRecuperacion(id: string): Promise<Recuperacion | null>;
  agregarRecuperacion(nueva: RecuperacionNueva): Promise<Recuperacion>;
  anularRecuperacion(id: string, anulacion: AnulacionConMotivo): Promise<void>;
}

/** Un castigo con lo que se lee de otras tablas. */
export interface CastigoLeido extends Castigo {
  clienteNombre: string;
  serie: string | null;
  numeroDelDocumento: string;
  tipoDelDocumento: string;
  /** Solo en lo devuelto de un cheque rechazado. */
  reciboDeOrigen?: string | null;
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
  /** El régimen de ISR del mes de la fecha; `no_aplica` si no tiene ISR aparte y `sin_datos` si no lo registró. */
  regimenIsr(empresaId: string, fecha: string): Promise<string>;
  estaInscrita(empresaId: string): Promise<boolean>;
  libroDeComprasActivo(cuentaId: string): Promise<boolean>;
}

/**
 * Desde qué día un monto **entero** cabe, ese día y todos los cortes siguientes. `null`: cabe desde el principio. Lee
 * los movimientos con las mismas condiciones del saldo al corte.
 */
export interface CabidaDeMovimientos {
  /** En el saldo del cargo (un movimiento que lo rebaja). */
  enElCargo(cargoId: string, montoCentavos: number, hoy: string): Promise<string | null>;
  /** En lo que falta por recuperar del castigo. */
  enElCastigo(castigoId: string, montoCentavos: number, hoy: string): Promise<string | null>;
}

/** Lo que identifica al archivo que se reemplaza, para la auditoría. Nunca la ruta ni el contenido. */
export interface RastroDeArchivo {
  huella: string | null;
  nombre: string | null;
  tipo: string;
  tamanoBytes: number;
  subidoEl: string;
  subidoPor: string | null;
}

export interface RastrosDeArchivos {
  de(archivoId: string): Promise<RastroDeArchivo | null>;
}
