import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { BaseDeActivo } from '../../../core/contratos/contabilidad.contratos.js';
import type { EscalonFiscal } from '../../dominio/cierre/foto-fiscal-del-ejercicio.js';
import type { DestinoDelResultado } from '../../dominio/cierre/destino-del-resultado.js';

/** La constancia de un año cerrado, como está en la base; los montos, en centavos. */
export interface DatosDeConstanciaDeCierre {
  ejercicio: number;
  partidaDeCierreId: string | null;
  partidaDeTrasladoId: string | null;
  tipoDePersona: 'individual' | 'juridica' | null;
  regimenIva: string | null;
  regimenIsr: string | null;
  destino: DestinoDelResultado;
  resultadoCentavos: number;
  resultadoDeAnterioresCentavos: number;
  resultadoNetoDeLaAperturaCentavos: number;
  isrRegistradoCentavos: number;
  retirosTrasladadosCentavos: number;
}

export interface ConstanciaDeEjercicio extends DatosDeConstanciaDeCierre {
  id: string;
}

export interface ConstanciasDeCierre {
  /** La que no se ha anulado; `null` si el año está abierto (o se cerró antes de que hubiera constancias). */
  vigente(ejercicio: number): Promise<ConstanciaDeEjercicio | null>;
  agregar(datos: DatosDeConstanciaDeCierre): Promise<ConstanciaDeEjercicio>;
  anular(id: string, datos: { usuarioId: string; motivo: string }): Promise<void>;
}

/** Una partida posterior que corrige o registra hechos de un año ya revisado. */
export interface PartidaDeOtroAnio {
  id: string;
  numero: number | null;
  fecha: string;
  glosa: string;
  totalCentavos: number;
}

/** Lecturas propias del cierre del año: corren dentro de la transacción en curso, limitadas por empresa (RLS). */
export interface ConsultasDelEjercicio {
  /** Debe − Haber de los traslados contabilizados con fecha posterior. */
  trasladosPosterioresA(fecha: string): Promise<Map<string, number>>;
  /** Los ids de las partidas de cierre contabilizadas del año (con constancia o sin ella). */
  cierresContabilizados(ejercicio: number): Promise<string[]>;
  /** Debe − Haber de esas partidas. */
  saldosDeLosCierres(ejercicio: number): Promise<Map<string, number>>;
  /** Partidas del período 13 en borrador o por aprobar. */
  partidasDelCierreSinContabilizar(ejercicio: number): Promise<number>;
  /** Las contabilizadas en años posteriores que son de hechos de ese año, o reversan una partida suya. */
  registradasDespues(ejercicio: number): Promise<PartidaDeOtroAnio[]>;
  /** De esas, las que movieron «Ajustes de ejercicios anteriores» (su cuenta o su rol). */
  reversasEnAjustes(ejercicio: number, cuentaDeAjustes: string | null): Promise<PartidaDeOtroAnio[]>;
  /** El historial fiscal de la empresa; vacío sin datos fiscales. */
  escalonesFiscales(): Promise<EscalonFiscal[]>;
}

export interface BasesFiscalesDeLosModulos {
  /** Las bases de cada bien en uso a la fecha; vacío si ningún módulo activo las lleva. */
  aLaFecha(operador: Operador, fecha: string): Promise<BaseDeActivo[]>;
}
