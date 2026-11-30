import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Marco } from '../../dominio/marcos/marco.js';
import type { MarcoDesde } from '../../dominio/marcos/marco-vigente.js';

/** Guarda y recupera los marcos contables de la empresa activa (una fila por ejercicio desde el que rigen). */
export interface RepositorioDeMarcos {
  /** Toma el candado de contabilizar de la empresa (dura la transacción), antes de leer o escribir. */
  bloquearContabilizacion(): Promise<void>;
  /** Todas las filas, de la más antigua a la más reciente. */
  listar(): Promise<MarcoDesde[]>;
  obtener(desdeEjercicio: number): Promise<MarcoDesde | null>;
  /** Crea la fila o cambia la que ya existe para ese ejercicio. */
  guardar(empresaId: string, fila: MarcoDesde): Promise<void>;
  /** Si hay partidas contabilizadas en ese ejercicio o en alguno posterior (sin contar las aperturas de los módulos). */
  hayPartidasDesde(ejercicio: number): Promise<boolean>;
}

/** El marco que rige cuando la empresa no tiene fila (variable de instalación `contabilidad.marco_por_omision`). */
export interface ConfiguracionDeMarco {
  marcoPorOmision(operador: Operador): Promise<Marco>;
}
