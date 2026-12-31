import type { ContrapartidaDeDiferencia } from '../../../core/contratos/produccion-costos.contratos.js';
import type { MontoConFecha } from '../../dominio/costos.js';
import type { ProductoConCosto } from '../../dominio/reparto-de-diferencia.js';

export interface PedidoDeDiferencias {
  /** Salidas de lotes cuyo costo pudo cambiar. */
  movimientos: string[];
  /** Fletes, rebajas y ajustes de costo cuyo reparto pudo tocar salidas de lotes. */
  documentos: string[];
  /** El evento que hizo revisar; nulo si lo pide el propio lote al guardarse. */
  eventoId: string | null;
}

export interface DiferenciaRegistrada {
  diferenciaId: string;
  ordenId: string;
  movimientoId: string;
  articuloId: string;
  tipoDeInventario: string;
  documentoDeCostoId: string | null;
  fecha: string;
  diferenciaCentavos: number;
  contrapartida: ContrapartidaDeDiferencia;
}

export interface LoteConCostosPendientes {
  ordenId: string;
  anio: number;
  numero: number;
  recetaNombre: string;
  montoCentavos: number;
}

/** Una diferencia sin poner al día, con los datos de su lote. */
export interface DiferenciaPorLote extends MontoConFecha {
  ordenId: string;
  anio: number;
  numero: number;
  recetaNombre: string;
  fechaDelLote: string;
}

export interface LotePorActualizar {
  ordenId: string;
  numero: number;
  fecha: string;
  documentoDeEntradaId: string;
  /** Lo que salió del lote, en su orden, con lo que hoy cuesta cada cosa. */
  productos: Array<ProductoConCosto & { movimientoDeEntradaId: string }>;
  diferencias: Array<MontoConFecha & { id: string }>;
}

export interface ActualizacionNueva {
  id: string;
  ordenId: string;
  fecha: string;
  montoCentavos: number;
  absorbidoCentavos: number;
  aResultadosCentavos: number;
  documentoDeAjusteId: string;
}

export interface Actualizacion {
  id: string;
  ordenId: string;
  anio: number;
  numero: number;
  recetaNombre: string;
  fecha: string;
  montoCentavos: number;
  estado: 'vigente' | 'anulada';
}

export interface DatosDeAnulacionDeActualizacion {
  usuarioId: string;
  motivo: string;
}

export interface RepositorioDeCostos {
  /** Anota lo que falta registrar de esos movimientos y documentos; repetirlo no anota nada. */
  registrar(pedido: PedidoDeDiferencias): Promise<DiferenciaRegistrada[]>;
  /** Las diferencias sin poner al día de los lotes terminados que se ven, por número de lote. */
  sinPonerAlDia(): Promise<DiferenciaPorLote[]>;
  /** El lote con su fila bloqueada y sus diferencias sin poner al día; `null` si no se ve o ya no está terminado. */
  bloquear(ordenId: string): Promise<LotePorActualizar | null>;
  agregar(actualizacion: ActualizacionNueva, diferenciaIds: readonly string[]): Promise<void>;
  actualizaciones(): Promise<Actualizacion[]>;
  actualizacion(id: string): Promise<(Actualizacion & { documentoDeAjusteId: string }) | null>;
  /** Las vigentes de un lote, de la última a la primera. */
  vigentesDe(ordenId: string): Promise<string[]>;
  /** La deja anulada y sus diferencias vuelven a estar pendientes. */
  anular(id: string, datos: DatosDeAnulacionDeActualizacion): Promise<void>;
  /** Si la empresa anotó algún lote vigente en ese año. */
  hayLotesEn(anio: number): Promise<boolean>;
}
