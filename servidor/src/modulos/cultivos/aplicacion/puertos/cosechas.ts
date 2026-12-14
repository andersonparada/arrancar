import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Cosecha, CosechaId } from '../../dominio/cosecha.js';
import type { PapelDeProducto } from '../../dominio/productos-de-cultivo.js';
import type { CosechaDto, FiltrosDeCosechas } from '../dto/cosecha.dto.js';

/** Guarda y recupera las cosechas. La seguridad por empresa, localidad y bodega (RLS) limita lo que se ve. */
export interface RepositorioDeCosechas {
  /** La cosecha con su fila bloqueada hasta el fin de la transacción. */
  buscarBloqueando(id: CosechaId): Promise<Cosecha | null>;
  /** Guarda la cosecha y sus renglones. */
  agregar(cosecha: Cosecha): Promise<void>;
  /** Guarda la anulación (lo único que cambia de una cosecha registrada). */
  guardarAnulacion(cosecha: Cosecha): Promise<void>;
}

/** Lecturas para pantallas: devuelven datos planos con el dinero completo (el caso de uso lo recorta). */
export interface ConsultasDeCosechas {
  listar(filtros: FiltrosDeCosechas): Promise<CosechaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  obtener(cosechaId: string): Promise<CosechaDto>;
}

/** Un producto del cultivo con lo que la cosecha copia de él (§5.3). */
export interface ProductoParaCosechar {
  articuloId: string;
  nombre: string;
  /** El tipo de inventario del artículo: Contabilidad usa el inventario de ese tipo (§9.3). */
  tipoDeInventario: string;
  papel: PapelDeProducto;
  /** El destino al que pertenece; nulo sale en cualquier destino. */
  destinoId: string | null;
  precioDeReferencia: string | null;
  costosDeVentaEstimados: string | null;
  cuentaEnProduccion: boolean;
}

/** Lo que una cosecha comprueba de otros registros de la empresa (siempre por su RLS). */
export interface ReferenciasDeCosechas {
  productosDelCultivo(cultivoId: string): Promise<ProductoParaCosechar[]>;
  /** La fecha más tardía hasta la que rige la carencia de las aplicaciones vigentes del ciclo; nula si no hay. */
  carenciaDelCiclo(cicloId: string): Promise<string | null>;
  /**
   * Las toneladas en la unidad base del artículo, con cuatro decimales.
   * @throws CosechaInvalida si el artículo no se mide por masa o la empresa no tiene la unidad «tonelada».
   */
  toneladasABase(articuloId: string, toneladas: string): Promise<string>;
}

/** Lo que el ciclo lleva a la fecha de una cosecha, para costearla (§3.6, punto 2). */
export interface CostosParaCosechar {
  /** Lo que queda en proceso: todas las filas del auxiliar hasta la fecha. */
  saldoCentavos: number;
  /** Los cargos hasta la fecha (costo real, §3.5). */
  costoRealCentavos: number;
  presupuestoTotalCentavos: number;
  /** El presupuesto de los meses posteriores al de la fecha. */
  presupuestoPosteriorCentavos: number;
  /** Lo ya cosechado que cuenta en la producción, en la unidad base, con cuatro decimales. */
  cosechadoQueCuenta: string;
}

export interface ConsultasParaCostear {
  aLaFecha(cicloId: string, fecha: string): Promise<CostosParaCosechar>;
}

/** Lo que Cultivos configuró para sus cosechas (`cultivos.cosecha.*` y `cultivos.carencia.*`). */
export interface ParametrosDeCosecha {
  costoProvisional: 'estimado' | 'acumulado';
  bloquearPorCarencia: boolean;
}

export interface ConfiguracionDeCosechas {
  obtener(operador: { cuentaId: string; empresaId: string }): Promise<ParametrosDeCosecha>;
}

export interface EntradaPedida {
  cosechaId: string;
  bodegaId: string;
  fecha: string;
  renglones: Array<{ articuloId: string; cantidad: string; costoCentavos: number; codigoDeLote: string }>;
}

/** Lo que Inventarios dejó por cada producto, en el orden pedido. */
export interface ProductoEntrado {
  movimientoId: string;
  articuloId: string;
  loteId: string | null;
  /** En la unidad base del artículo. */
  cantidadBase: string;
}

export interface EntradaHecha {
  documentoId: string;
  renglones: ProductoEntrado[];
}

/** Las órdenes que Cultivos le pide a Inventarios, que atiende por el mediador. */
export interface InventarioParaCosechar {
  /** @throws MesCerrado, RecursoNoEncontrado (la bodega o un artículo que el operador no ve)… */
  meter(operador: Operador, pedido: EntradaPedida): Promise<EntradaHecha>;
  /** @throws ExistenciaNegativa si lo cosechado ya salió de la bodega. */
  anular(operador: Operador, entrada: { cosechaId: string; motivo: string }): Promise<void>;
}
