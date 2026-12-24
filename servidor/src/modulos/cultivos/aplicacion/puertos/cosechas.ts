import type { BaseDeLaCosecha } from '../../dominio/base-de-la-cosecha.js';
import type { PedirParcela } from '../../dominio/parcela-de-la-cosecha.js';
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
  /** Lo ya cosechado del producto principal (todas sus calidades), en la unidad base, con cuatro decimales. */
  cosechadoQueCuenta: string;
}

/** El valor de referencia (cantidad por precio copiado) de lo cosechado y vigente de un ciclo, en centavos. */
export interface ValorCosechado {
  totalCentavos: number;
  /** La parte que son subproductos. */
  subproductosCentavos: number;
}

/** Lo que el ciclo espera y lleva cosechado de un coproducto, en la unidad base de su artículo, con cuatro decimales. */
export interface CoproductoDelCiclo {
  articuloId: string;
  /** Nulo si el ciclo no anotó su producción esperada. */
  esperado: string | null;
  cosechado: string;
}

export interface ConsultasParaCostear {
  /** Lo esperado y lo cosechado (vigente) de cada coproducto del ciclo; solo vienen los que tienen alguna de las dos. */
  coproductosDelCiclo(cicloId: string): Promise<CoproductoDelCiclo[]>;
  aLaFecha(cicloId: string, fecha: string): Promise<CostosParaCosechar>;
  /** Lo cosechado del ciclo, sin el alcance de bodegas de quien registra. */
  valorCosechado(cicloId: string): Promise<ValorCosechado>;
}

/** Lo que Cultivos configuró para sus cosechas (`cultivos.cosecha.*`, `cultivos.cosechas.*` y `cultivos.carencia.*`). */
export interface ParametrosDeCosecha {
  costoProvisional: 'estimado' | 'acumulado';
  bloquearPorCarencia: boolean;
  /** Qué hace una cosecha de coproducto sin el principal: costo por equivalentes, valor neto, o no se acepta. */
  coproductoAparte: 'equivalente_por_valor' | 'valor_neto' | 'rechazar';
  /** Qué hace una cosecha de solo subproductos: valor neto con tope en el saldo, sin valor, o no se acepta. */
  subproductoAparte: 'valor_neto_con_tope' | 'sin_valor' | 'rechazar';
  /** Porcentaje del valor cosechado del ciclo desde el cual el subproducto deja de ser de poca importancia. */
  umbralSubproductoImportante: number;
  /** Qué hace una cosecha costeada por equivalentes si el ciclo no tiene su producción esperada: avisar o bloquear. */
  sinProduccionEsperada: 'avisar' | 'bloquear';
  /** Avisar a quien ve costos cuando queda costo del ciclo sin absorber por los topes de valor neto. */
  avisarCostoSinAbsorber: boolean;
  /** Qué hace una cosecha de subproductos con el ciclo ya cerrado: rechazar, entrar a costo cero o como otros ingresos. */
  subproductoTrasCierre: 'rechazar' | 'costo_cero' | 'otros_ingresos';
  /** Hasta cuántos días después del cierre se reciben subproductos del ciclo. */
  diasSubproductoTrasCierre: number;
  /** Si la cosecha pide de qué parcela salió. */
  pedirParcela: PedirParcela;
  /** La base de la renta en porcentaje que el ciclo copia con su primera cosecha. */
  baseDeLaCosecha: BaseDeLaCosecha;
}

/** Los roles de Contabilidad que reciben un subproducto de un ciclo cerrado como otros ingresos. */
export const ROLES_DE_OTROS_INGRESOS_DE_SUBPRODUCTOS = ['otros_ingresos_de_subproductos', 'otros_ingresos'] as const;

/** Si Contabilidad está activa, qué falta enlazar para recibir otros ingresos (el hecho contable no puede quedar por resolver). */
export interface EnlacesDeOtrosIngresos {
  /** Los roles que faltan; vacío si Contabilidad está apagada o alguno de los dos tiene enlace. */
  rolesPorEnlazar(operador: Operador): Promise<string[]>;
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
