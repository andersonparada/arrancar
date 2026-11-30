import type { InicioContable } from '../../dominio/inicio.js';

export type BloqueoDelInicio = 'compartido' | 'exclusivo';

/** Guarda y recupera el inicio de la contabilidad de la empresa activa (una fila por empresa). */
export interface RepositorioInicios {
  /**
   * @param bloqueo `compartido` al crear cuentas (leen la máscara) y `exclusivo` al guardar el inicio (la cambian):
   * así una máscara nueva y la primera cuenta no se cruzan sin verse.
   * `exclusivo` también toma antes el candado de contabilizar de la empresa (mismo orden que quien contabiliza).
   */
  obtener(bloqueo?: BloqueoDelInicio): Promise<InicioContable | null>;
  /**
   * Toma el candado de contabilizar de la empresa (dura lo que la transacción; repetirlo no espera). Quien hace
   * efectiva una partida lo toma ANTES de leer el inicio y de tocar períodos o correlativos.
   */
  bloquearContabilizacion(): Promise<void>;
  /** Si ya hay alguna partida contabilizada en la empresa. */
  hayPartidasContabilizadas(): Promise<boolean>;
  agregar(inicio: InicioContable): Promise<void>;
  guardar(inicio: InicioContable): Promise<void>;
}
