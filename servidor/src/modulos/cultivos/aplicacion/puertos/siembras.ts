import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { NodoDeRama, OcupacionEnLaRama } from '../../dominio/tierra-sembrada.js';
import type { CultivoParaSiembra, ClaseDeCiclo } from '../../dominio/reglas-de-clase.js';
import type { FactoresDeSuperficie, UnidadDeSuperficie } from '../../dominio/superficie.js';

/** Cómo es una parcela en una fecha, según Parcelas (la orden `parcelas.obtener_parcela_en_fecha`). */
export interface ParcelaEnFecha {
  codigo: string;
  nombre: string;
  localidadId: string;
  activa: boolean;
  /** Centésimas de m²; nulo si no tiene medición. */
  superficieUtilCentesimas: number | null;
  uso: string | null;
}

/** Lo que Cultivos le pregunta a Parcelas, sin conocer sus tablas. */
export interface ParcelasVisibles {
  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  enFecha(operador: Operador, parcelaId: string, fecha: string): Promise<ParcelaEnFecha>;
}

/** Los árboles de terrenos y divisiones, según Parcelas (la orden `parcelas.rama_de_parcelas`). */
export interface RamasDeParcelas {
  /** Todas las parcelas de los árboles donde están las pedidas, con su superficie útil en la fecha. */
  ramaDe(operador: Operador, pedido: { parcelaIds: string[]; fecha: string }): Promise<NodoDeRama[]>;
}

/** Candado por parcela: dos registros a la vez en la misma parcela no pasan los dos (`diseno-cultivos.md` §3.3). */
export interface CandadosDeParcelas {
  /** Toma el candado de cada parcela hasta el fin de la transacción, siempre en el mismo orden. */
  tomar(parcelaIds: readonly string[]): Promise<void>;
}

/** Los factores de conversión y las varas de la cuerda, de la configuración de Parcelas. */
export interface ConfiguracionDeSuperficies {
  factores(operador: Operador): Promise<FactoresDeSuperficie>;
  varasPorLadoDeCuerda(operador: Operador): Promise<number>;
  /** La unidad en que la empresa lee sus superficies (`parcelas.unidades.unidad_para_mostrar`). */
  unidadParaMostrar(operador: Operador): Promise<UnidadDeSuperficie>;
}

/** Lo que un ciclo abierto ocupa de una parcela, con qué ciclo es. */
export interface OcupacionAbierta extends OcupacionEnLaRama {
  codigoDelCiclo: string;
  clase: ClaseDeCiclo;
}

/** Lo que las parcelas tienen ocupado por ciclos y plantaciones. */
export interface OcupacionDeParcelas {
  /** Los ciclos abiertos (planificados o en curso) de esas parcelas, salvo `excluirCicloId`. */
  abiertasDe(parcelaIds: readonly string[], excluirCicloId: string | null): Promise<OcupacionAbierta[]>;
  /** Los códigos de las plantaciones en formación o en producción que usan la parcela. */
  plantacionesVigentesDe(parcelaId: string): Promise<string[]>;
  /** Las plantaciones en formación o en producción que usan la parcela, con su fecha de siembra. */
  plantacionesOcupantesDe(parcelaId: string): Promise<Array<{ codigo: string; desde: string }>>;
  /** Cuántos ciclos y plantaciones, de cualquier estado, usan la parcela. */
  usosEnHistorial(parcelaId: string): Promise<number>;
}

export interface PlantacionParaCiclo {
  localidadId: string;
  cultivoId: string;
  estado: 'en_formacion' | 'en_produccion' | 'retirada' | 'perdida';
}

export interface CicloParaAsociar {
  localidadId: string;
  cultivoId: string;
  abierto: boolean;
  /** Si el ciclo ya es asociado de otro, no puede ser el principal de un tercero. */
  asociadoACicloId: string | null;
  /** Las parcelas del ciclo y el área de cada una, en centésimas de m². */
  parcelas: ReadonlyArray<{ parcelaId: string; areaCentesimas: number }>;
}

export interface AsociadoAbierto {
  codigo: string;
  parcelas: CicloParaAsociar['parcelas'];
}

/** Lo que los ciclos y las plantaciones comprueban de otros registros de la empresa (siempre por su RLS). */
export interface ReferenciasDeSiembras {
  /** @throws RecursoNoEncontrado si no existe. */
  cultivo(cultivoId: string): Promise<CultivoParaSiembra & { activo: boolean }>;
  variedadEsDelCultivo(variedadId: string, cultivoId: string): Promise<boolean>;
  destinoExiste(destinoId: string): Promise<boolean>;
  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  localidadActiva(localidadId: string): Promise<boolean>;
  plantacion(plantacionId: string): Promise<PlantacionParaCiclo | null>;
  ciclo(cicloId: string): Promise<CicloParaAsociar | null>;
  /** Si otro ciclo, de cualquier estado, es asociado de este. */
  tieneAsociados(cicloId: string): Promise<boolean>;
  /** Los ciclos asociados abiertos (planificados o en curso) de un principal, con sus parcelas. */
  asociadosAbiertosDe(cicloId: string): Promise<AsociadoAbierto[]>;
  /** Si el ciclo tiene algo en el auxiliar de costos o labores (cada paso suma lo suyo). */
  cicloTieneMovimientos(cicloId: string): Promise<boolean>;
  /** Si el ciclo es el origen o el nuevo de una división vigente. */
  estaEnDivisionVigente(cicloId: string): Promise<boolean>;
  /** Los contratos que tienen renta en especie vigente devengada en el ciclo, sin repetir. */
  contratosConRentaEnCiclo(cicloId: string): Promise<string[]>;
  /** Cuáles de esas parcelas tienen labores en el ciclo. */
  parcelasConLabores(cicloId: string, parcelaIds: readonly string[]): Promise<string[]>;
  /** Los códigos de esas parcelas que tienen cosechas en el ciclo, vigentes o anuladas. */
  parcelasConCosechas(
    cicloId: string,
    parcelaIds: readonly string[],
  ): Promise<Array<{ codigo: string; nombre: string } | null>>;
}
