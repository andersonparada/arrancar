import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { CostoAnterior } from '../../dominio/costos-antes-del-inicio.js';
import type { CompraAnteriorDto } from '../dto/saldo-inicial.dto.js';

/** La fecha de inicio de la empresa y si su carga inicial ya se cerró (vive en Empresas; se pregunta por el mediador). */
export interface CargaInicialDeLaEmpresa {
  obtener(operador: Operador): Promise<{ fechaDeInicio: string | null; cerrada: boolean }>;
}

/** Lo que el saldo inicial comprueba de otros registros de la empresa (siempre por su RLS). */
export interface ReferenciasDeSaldoInicial {
  rubroActivo(rubroId: string): Promise<boolean>;
  nombreDeRubro(rubroId: string): Promise<string>;
  estaEnDivisionVigente(cicloId: string): Promise<boolean>;
  /** Si el ciclo tuvo algo más que su saldo inicial (vigente o anulado), aunque el operador no vea la bodega. */
  conRegistrosPropios(cicloId: string): Promise<boolean>;
  /** Las compras anteriores al inicio cargadas vigentes al ciclo o a la bolsa común de su localidad. */
  comprasAnteriores(pedido: PedidoDeComprasAnteriores): Promise<CompraAnteriorDto[]>;
  /** Lo marcado vigente como «ya contado» en el saldo del ciclo, en centavos. */
  marcadoComoYaContado(cicloId: string): Promise<number>;
  /** Las cosechas vigentes del ciclo que entraron a la bodega en Q0.00. */
  cosechasSinCosto(cicloId: string): Promise<number>;
}

export interface PedidoDeComprasAnteriores {
  cicloId: string;
  localidadId: string;
  antesDe: string;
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

/** Un activo que una plantación que ya producía al empezar puede tomar como suyo. */
export interface ActivoLigable {
  id: string;
  codigo: string;
  descripcion: string;
}

/** Los activos del balance, sin dar de baja, que no creó otro módulo y que ninguna plantación tiene (por descripción). */
export interface ActivosLigables {
  ligables(): Promise<ActivoLigable[]>;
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

/** Lo que la revisión de la carga cuenta de toda la empresa, sin el recorte de localidad (S-1, R-10). */
export interface ResumenDeCargaInicial {
  /** Ciclos abiertos que ya empezaron antes de la fecha y no traen costo acumulado al corte. */
  ciclosSinSaldo: number;
  /** Plantaciones en producción sin activo ligado. */
  plantacionesSinActivo: number;
  /** Ciclos con saldo inicial. */
  ciclosConSaldo: number;
  /** Localidades de la empresa. */
  localidades: number;
}

/** Un registro por revisar de los saldos iniciales: compras anteriores cargadas aparte o un corte distinto. */
export interface RenglonDeRevisionDeSaldos {
  hallazgo: 'compras_en_ciclo' | 'compras_en_bolsa' | 'corte_distinto';
  registroId: string;
  /** El ciclo o la localidad, o `null` si el operador no lo ve. */
  nombre: string | null;
  cantidad: number | null;
  corte: string | null;
  /** Cuántos registros de esta clase hay en toda la empresa. */
  total: number;
}

/** Lo que Cultivos mira de sus registros para revisar la carga inicial y para cuidar la fecha de inicio. */
export interface ConsultasDeCargaInicial {
  /** Los ciclos abiertos que ya empezaron antes de la fecha sin costo al corte, solo los que el operador ve (los primeros 100). */
  ciclosSinSaldoInicial(antesDe: string): Promise<RegistroDeCarga[]>;
  /** Las plantaciones en producción sin activo ligado que el operador ve (las primeras 100). */
  plantacionesSinActivo(): Promise<RegistroDeCarga[]>;
  /** Los conteos de toda la empresa (función `security definer`): los avisos cuentan lo que el operador no ve. */
  resumenDeLaEmpresa(antesDe: string): Promise<ResumenDeCargaInicial>;
  /** Cuántas localidades ve el operador: si son menos que las de la empresa, no ve todo. */
  localidadesQueVe(): Promise<number>;
  /** Cuántos ciclos de toda la empresa (sin la RLS de localidad) tienen un corte igual o posterior a la fecha. */
  ciclosConCorteDesde(fecha: string): Promise<number>;
  /** Los registros vigentes con costo antes de la fecha, de toda la empresa (función `security definer`). */
  costosAntesDe(fecha: string): Promise<CostoAnterior[]>;
  /** Los registros por revisar de toda la empresa (hasta 100 por clase), nombrados con lo que ve el operador. */
  revisionDeSaldosIniciales(fechaDeInicio: string): Promise<RenglonDeRevisionDeSaldos[]>;
}
