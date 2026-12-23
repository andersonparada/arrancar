import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Aplicacion, AplicacionId } from '../../dominio/aplicacion.js';
import type { AplicacionDto, FiltrosDeAplicaciones } from '../dto/aplicacion.dto.js';

/** Guarda y recupera las aplicaciones. La seguridad por empresa, localidad y bodega (RLS) limita lo que se ve. */
export interface RepositorioDeAplicaciones {
  /** La aplicación con su fila bloqueada hasta el fin de la transacción. */
  buscarBloqueando(id: AplicacionId): Promise<Aplicacion | null>;
  /** Guarda la aplicación y sus renglones. */
  agregar(aplicacion: Aplicacion): Promise<void>;
  /** Guarda la anulación (lo único que cambia de una aplicación registrada). */
  guardarAnulacion(aplicacion: Aplicacion): Promise<void>;
  /** Lo recalculado que se llevó a variación (ciclo ya cerrado) y no está en el auxiliar, por movimiento, en centavos con signo. */
  variacionesDe(aplicacionId: string): Promise<Map<string, number>>;
  /**
   * Si un recálculo hecho con su ciclo cerrado pasó desde la variación a un ciclo que salió de él y nada lo ha
   * regularizado. No cuentan las filas que compensan un ajuste ni las ya compensadas.
   */
  tieneRecalculoRepartido(aplicacionId: string): Promise<boolean>;
}

/** Lecturas para pantallas: devuelven datos planos con el dinero completo (el caso de uso lo recorta). */
export interface ConsultasDeAplicaciones {
  listar(filtros: FiltrosDeAplicaciones): Promise<AplicacionDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  obtener(aplicacionId: string): Promise<AplicacionDto>;
}

/** Lo de la labor de la que salen los insumos. */
export interface LaborParaAplicar {
  cicloId: string;
  rubroId: string;
  estado: 'vigente' | 'anulada';
}

/** Lo de un insumo que la aplicación necesita: su carencia, la dosis recomendada y su tipo de inventario. */
export interface InsumoParaAplicar {
  nombre: string;
  tipoDeInventario: string;
  diasDeCarencia: number | null;
  /** Por hectárea, en la unidad base del artículo. */
  dosisRecomendada: string | null;
}

/** Lo que una aplicación comprueba de otros registros de la empresa (siempre por su RLS). */
export interface ReferenciasDeAplicaciones {
  labor(laborId: string): Promise<LaborParaAplicar | null>;
  rubroActivo(rubroId: string): Promise<boolean>;
  /** Los artículos que existen y el operador ve, por su id. */
  insumos(articuloIds: readonly string[]): Promise<Map<string, InsumoParaAplicar>>;
}

export interface SalidaPedida {
  aplicacionId: string;
  bodegaId: string;
  fecha: string;
  renglones: Array<{ articuloId: string; loteId: string | null; cantidad: string; unidadId: string | null }>;
}

/** Lo que Inventarios dejó por cada insumo, en el orden pedido. */
export interface InsumoSacado {
  movimientoId: string;
  articuloId: string;
  loteId: string | null;
  costoCentavos: number;
  /** En la unidad base del artículo. */
  cantidadBase: string;
  cantidadEscrita: string;
  unidadEscritaId: string | null;
}

export interface SalidaHecha {
  documentoId: string;
  renglones: InsumoSacado[];
}

/** Las órdenes que Cultivos le pide a Inventarios, que atiende por el mediador. */
export interface InventarioParaAplicar {
  /** @throws ExistenciaNegativa, MesCerrado, RecursoNoEncontrado (la bodega o un artículo que el operador no ve)… */
  sacar(operador: Operador, pedido: SalidaPedida): Promise<SalidaHecha>;
  anular(operador: Operador, entrada: { aplicacionId: string; motivo: string }): Promise<void>;
}

/** Un insumo ya aplicado que Inventarios recosteó, con lo del ciclo que hace falta para anunciarlo. */
export interface InsumoAfectado {
  movimientoId: string;
  articuloId: string;
  aplicacionId: string;
  cicloId: string;
  localidadId: string;
  cultivoId: string;
  claseDeCiclo: string;
}

/** Un ajuste de división que movió la variación de producción por un recálculo (`a_variacion` o `desde_variacion`). */
export interface AjusteAVariacion {
  ajusteId: string;
  divisionId: string;
  tratamiento: 'a_variacion' | 'desde_variacion';
  /** El ciclo que cede: el origen de esa división. */
  cicloDeOrigenId: string;
  cultivoDeOrigenId: string;
  claseDeOrigen: string;
  /** El ciclo que recibe. */
  cicloNuevoId: string;
  cultivoNuevoId: string;
  claseNueva: string;
  destinoNuevoId: string | null;
  localidadId: string;
  fecha: string;
  montoCentavos: number;
}

/** Qué revisar: el costo propio de unos movimientos y los repartos de unos documentos de costo. */
export interface PedidoDeRecalculos {
  movimientos: string[];
  documentos: string[];
}

/** Algo que falta registrar, sin su monto: quien lo causó puede no ver los costos de Cultivos. */
export interface RecalculoPorRegistrar extends InsumoAfectado {
  /** El flete, la rebaja o el ajuste de un cierre; nulo si es el costo propio. */
  documentoDeCostoId: string | null;
  /** La del movimiento o la del documento. */
  fecha: string;
}

export interface RecalculoHecho {
  recalculoId: string;
  tratamiento: 'al_ciclo' | 'a_variacion';
  /** Solo para el evento. */
  diferenciaCentavos: number;
}

export type AjusteDeRecalculo = AjusteAVariacion & { recalculoId: string };

/** El recálculo de los insumos aplicados, que corre con funciones acotadas y no con la RLS del operador (S-1). */
export interface RecalculosDeInsumos {
  porRegistrar(pedido: PedidoDeRecalculos): Promise<RecalculoPorRegistrar[]>;
  /** @returns lo registrado, o `null` si ya no falta nada o la aplicación ya no existe. */
  registrar(entrada: {
    movimientoId: string;
    documentoDeCostoId: string | null;
    eventoId: string | null;
    fecha: string;
  }): Promise<RecalculoHecho | null>;
  /** Lo que esos recálculos movieron de la variación por ciclos nuevos de divisiones (a ella o desde ella). */
  ajustesDe(recalculoIds: readonly string[]): Promise<AjusteDeRecalculo[]>;
}
