import type { Diagnostico, DiagnosticoId } from '../../dominio/diagnostico.js';
import type { Especie } from '../../dominio/especies.js';
import type { Lactancia, MotivoDeCierreDeLactancia } from '../../dominio/lactancia.js';
import type { Parto, PartoId, TipoDeParto } from '../../dominio/parto.js';
import type { Servicio, ServicioId } from '../../dominio/servicio.js';

/** Un servicio guardado con quién lo registró (para reconocer el reintento de la misma persona). */
export interface ServicioGuardado {
  servicio: Servicio;
  registradoPor: string | null;
}

export interface PartoGuardado {
  parto: Parto;
  registradoPor: string | null;
}

export interface DiagnosticoGuardado {
  diagnostico: Diagnostico;
  registradoPor: string | null;
}

/** Guarda y recupera los servicios. La seguridad por empresa y por finca de la hembra (RLS) limita lo que se ve. */
export interface RepositorioServicios {
  buscar(id: ServicioId): Promise<Servicio | null>;
  /**
   * La especie del macho propio del servicio, aunque esté en una finca que el operador no ve; `null` si el servicio no
   * tiene macho del hato.
   */
  especieDelToro(id: ServicioId): Promise<Especie | null>;
  /** El servicio que ya creó esa clave de captura, entre los que el operador ve. */
  buscarPorClave(claveDeCaptura: string): Promise<ServicioGuardado | null>;
  /** Las fechas de los servicios de la hembra. */
  fechasDeLaHembra(hembraId: string): Promise<string[]>;
  /** Devuelve falso si no se guardó por chocar con otro de la misma clave de captura. */
  agregar(servicio: Servicio): Promise<boolean>;
  eliminar(servicio: Servicio): Promise<void>;
}

/** Guarda y recupera los diagnósticos. */
export interface RepositorioDiagnosticos {
  buscar(id: DiagnosticoId): Promise<Diagnostico | null>;
  buscarPorClave(claveDeCaptura: string): Promise<DiagnosticoGuardado | null>;
  /** Devuelve falso si no se guardó por chocar con otro de la misma clave de captura. */
  agregar(diagnostico: Diagnostico): Promise<boolean>;
  eliminar(diagnostico: Diagnostico): Promise<void>;
}

/** Lo que se necesita saber de los demás partos de la madre. */
export interface PartoVigente {
  fecha: string;
  tipo: TipoDeParto;
}

/** Guarda y recupera los partos; nunca los borra, solo los anula. */
export interface RepositorioPartos {
  /** Bloquea el parto hasta que termine la transacción: se toma antes que los lotes. */
  bloquear(partoId: string): Promise<void>;
  buscar(id: PartoId): Promise<Parto | null>;
  /** El parto que ya creó esa clave de captura, entre los que el operador ve. */
  buscarPorClave(claveDeCaptura: string): Promise<PartoGuardado | null>;
  /** Devuelve falso si no se guardó por chocar con otro de la misma clave de captura. */
  agregar(parto: Parto): Promise<boolean>;
  /** Guarda la anulación. */
  guardar(parto: Parto): Promise<void>;
  /** La fecha y el tipo de los partos vigentes de la madre. */
  vigentesDeLaMadre(madreId: string): Promise<PartoVigente[]>;
  /** Los animales que nacieron de ese parto. */
  criasDelParto(partoId: string): Promise<string[]>;
}

/** Cómo termina una lactancia: sin fecha mientras sigue abierta. */
export type CierreDeLactancia = Pick<Lactancia, 'hasta' | 'motivoDeCierre'>;

export interface NuevaLactancia {
  hembraId: string;
  partoId: string | null;
  desde: string;
}

/** Las lactancias: una abierta a la vez por hembra (la base lo exige). */
export interface RepositorioLactancias {
  vigenteDe(hembraId: string): Promise<Lactancia | null>;
  /** La más reciente (por fecha de inicio), abierta o cerrada. */
  ultimaDe(hembraId: string): Promise<Lactancia | null>;
  abrir(datos: NuevaLactancia): Promise<void>;
  cerrar(lactanciaId: string, cierre: { hasta: string; motivo: MotivoDeCierreDeLactancia }): Promise<void>;
  /** Borra la lactancia que abrió el parto (al anularlo) y la devuelve para dejarla en la auditoría. */
  eliminarDelParto(partoId: string): Promise<Lactancia | null>;
  /**
   * Devuelve a la lactancia de la hembra que terminó ese día con motivo `otro` (la que cerró el parto anulado) el cierre
   * de la lactancia borrada: abierta si esta lo estaba, o con su mismo `hasta` y motivo (secado, o el parto siguiente).
   */
  reabrirLaCerradaEl(hembraId: string, hasta: string, herencia: CierreDeLactancia): Promise<Lactancia | null>;
}
