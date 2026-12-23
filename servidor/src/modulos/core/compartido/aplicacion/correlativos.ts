import type { ContextoEmpresa } from './contexto-empresa.js';

/** Número consecutivo asignado y el año al que pertenece (0 si el correlativo no se reinicia por año). */
export interface NumeroAsignado {
  numero: number;
  anio: number;
}

/**
 * Consecutivos internos de comprobantes por empresa y clave (`<modulo>.<recurso>`, como
 * `bancos.notas_de_credito`). Se usa dentro de la unidad de trabajo del caso de uso: si la
 * operación falla y se deshace, el número también, así que no quedan huecos por errores.
 * Los huecos que sí pueden quedar (al eliminar un registro) los explica la auditoría.
 */
export interface Correlativos {
  /**
   * El siguiente número de la clave para la empresa del contexto. `fecha` (`AAAA-MM-DD`) es la del
   * documento: solo cuenta si la empresa reinicia el correlativo cada año.
   */
  siguiente(clave: string, fecha: string): Promise<NumeroAsignado>;

  /**
   * Toma `cantidad` números seguidos de una vez, sin huecos, y devuelve el primero. Para quien crea muchos comprobantes
   * en una sola transacción.
   */
  reservar(clave: string, fecha: string, cantidad: number): Promise<NumeroAsignado>;

  /**
   * El número que entregaría `siguiente`, sin bloquear ni consumir nada (1 si aún no hay fila). Sirve
   * para la vista previa; otra operación puede tomarlo antes.
   */
  proximo(clave: string, fecha: string): Promise<NumeroAsignado>;

  /**
   * Fija el próximo número de la clave (crea la fila si no existe). Va de 1 a 9 999 999 y solo sube:
   * igual al actual no cambia nada y menor falla con `CorrelativoNoPuedeBajar`. Con reinicio anual
   * afecta solo el año de `fecha`. Quien lo llama decide si la numeración aún no se usó.
   */
  fijarProximo(clave: string, fecha: string, numero: number): Promise<void>;
}

/** Decide si la empresa reinicia sus correlativos cada año (`core.correlativos.reinicio_anual`). */
export interface PoliticaDeReinicioAnual {
  aplica(contexto: ContextoEmpresa): Promise<boolean>;
}
