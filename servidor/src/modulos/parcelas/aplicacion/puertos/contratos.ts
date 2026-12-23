import type { Contrato, ContratoId } from '../../dominio/contrato.js';
import type { ParcelaDelContrato } from '../../dominio/datos-de-contrato.js';
import type { ContratoDto, FiltrosDeContratos } from '../dto/contrato.dto.js';

/**
 * Guarda y recupera los contratos con sus parcelas. La seguridad por empresa y por localidad (RLS) limita lo que se
 * ve; el contrato y sus parcelas se escriben en la misma transacción.
 */
export interface RepositorioContratos {
  /** Con la fila bloqueada hasta el final de la transacción; `null` si no existe o el operador no la ve. */
  buscarBloqueando(id: ContratoId): Promise<Contrato | null>;
  agregar(contrato: Contrato, parcelas: ParcelaDelContrato[]): Promise<void>;
  guardar(contrato: Contrato): Promise<void>;
  /** Cambia las parcelas del contrato por estas. */
  reemplazarParcelas(contrato: Contrato, parcelas: ParcelaDelContrato[]): Promise<void>;
  /** Quita el contrato y sus parcelas (los usos que abrió se quitan antes). */
  eliminar(contrato: Contrato): Promise<void>;
}

/** Otro contrato recibido y vigente que cubre una de las parcelas, para el aviso de traslape. */
export interface ContratoQueTraslapa {
  contratoId: string;
  numero: number;
  parcelaCodigo: string;
}

/** Lecturas para pantallas: datos planos, con las parcelas de cada contrato y sin avisos. */
export interface ConsultasContratos {
  /** Los más recientes primero. */
  listar(filtros: FiltrosDeContratos): Promise<ContratoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no lo ve. */
  obtener(contratoId: string): Promise<ContratoDto>;
  /** Los contratos recibidos y no anulados que incluyen alguna de esas parcelas; los más recientes primero. */
  recibidosSobre(parcelaIds: readonly string[]): Promise<ContratoDto[]>;
  /**
   * Otros contratos recibidos y vigentes sobre esas parcelas cuyas fechas se traslapan con las dadas (`fin` nulo es
   * indefinido).
   */
  recibidosQueTraslapan(consulta: {
    contratoId: string;
    parcelaIds: string[];
    desde: string;
    hasta: string | null;
  }): Promise<ContratoQueTraslapa[]>;
}

/** Lo que el contrato lee de los terceros (que son de la cuenta) y de Inventarios (de la empresa). */
export interface ReferenciasDeContratos {
  /** El nombre del tercero activo de la cuenta, o `null` si no existe o es de otra cuenta. */
  nombreDelTercero(terceroId: string): Promise<string | null>;
  /** El tercero activo cuyo NIT o nombre es ese texto (para importar), o `null` si no hay uno solo. */
  terceroPorNitONombre(texto: string): Promise<string | null>;
  /** Si el artículo de Inventarios existe en la empresa y está activo. */
  articuloActivo(articuloId: string): Promise<boolean>;
  /** La unidad activa de la empresa; `null` si no existe, está inactiva o es de otra. */
  unidadActiva(unidadId: string): Promise<{ nombre: string; simbolo: string } | null>;
}
