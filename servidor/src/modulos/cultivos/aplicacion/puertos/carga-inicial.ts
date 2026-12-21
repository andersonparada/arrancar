import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** La fecha de inicio de la empresa y si su carga inicial ya se cerró (vive en Empresas; se pregunta por el mediador). */
export interface CargaInicialDeLaEmpresa {
  obtener(operador: Operador): Promise<{ fechaDeInicio: string | null; cerrada: boolean }>;
}

/** Lo que el saldo inicial comprueba de otros registros de la empresa (siempre por su RLS). */
export interface ReferenciasDeSaldoInicial {
  rubroActivo(rubroId: string): Promise<boolean>;
}

/** Lo que Cultivos sabe de un activo de Activos fijos para ligarlo a una plantación que ya existía al empezar. */
export interface ActivoExistente {
  id: string;
  descripcion: string;
  /** `activo` es el único que entra al balance; los bienes de control y de terceros no se ligan a una plantación. */
  tipoDeRegistro: 'activo' | 'bien_de_control' | 'de_terceros';
  estado: 'en_construccion' | 'en_uso' | 'dado_de_baja';
  /** El módulo que lo creó con su orden, o `null` si nació en Activos fijos (saldo inicial o alta propia). */
  moduloDeOrigen: string | null;
}

/** Los activos de Activos fijos que Cultivos lee (`usaTablasDe`), dentro de la RLS de la empresa. */
export interface ActivosExistentes {
  buscar(activoId: string): Promise<ActivoExistente | null>;
  /** La plantación (vigente o retirada) que ya tiene ese activo, si hay. */
  plantacionDelActivo(activoId: string): Promise<string | null>;
}

/** El saldo de un rol de balance de Cultivos a una fecha, por cultivo o por localidad (positivo = deudor). */
export interface SaldoDeCultivos {
  rol: 'cultivos_en_proceso' | 'plantaciones_en_formacion' | 'costos_agricolas_por_distribuir';
  /** El cultivo (los dos primeros roles) o la localidad (la bolsa). */
  llave: string;
  etiqueta: string;
  montoCentavos: number;
}

/**
 * Los saldos de los auxiliares de Cultivos a una fecha para Contabilidad. Se leen sin la RLS de localidad: quien abre la
 * contabilidad puede no ver todas las localidades y la apertura no puede quedar corta sin que nadie se entere (S-1).
 */
export interface SaldosDeCultivos {
  hasta(fecha: string): Promise<SaldoDeCultivos[]>;
}

/** Una llave que Cultivos ofrece para enlazar un rol con una cuenta contable. */
export interface LlaveDeCultivos {
  id: string;
  nombre: string;
  activo: boolean;
}

/** Los cultivos y las localidades, que son las llaves de los roles contables de Cultivos. */
export interface LlavesDeCultivos {
  cultivos(): Promise<LlaveDeCultivos[]>;
  localidades(): Promise<LlaveDeCultivos[]>;
}

/** Un registro que la revisión de la carga inicial señala. */
export interface RegistroDeCarga {
  id: string;
  nombre: string;
}

/** Lo que Cultivos mira de sus registros para revisar la carga inicial y para cuidar la fecha de inicio. */
export interface ConsultasDeCargaInicial {
  /** Ciclos abiertos que ya empezaron antes de la fecha y no traen costo acumulado al corte (los primeros 101). */
  ciclosSinSaldoInicial(antesDe: string): Promise<RegistroDeCarga[]>;
  /** Plantaciones en producción sin activo ligado (los primeros 101). */
  plantacionesSinActivo(): Promise<RegistroDeCarga[]>;
  /** Cuántos ciclos tienen saldo inicial. */
  ciclosConSaldoInicial(): Promise<number>;
  /** Cuántos ciclos de toda la empresa (sin la RLS de localidad) tienen un corte igual o posterior a la fecha. */
  ciclosConCorteDesde(fecha: string): Promise<number>;
}
