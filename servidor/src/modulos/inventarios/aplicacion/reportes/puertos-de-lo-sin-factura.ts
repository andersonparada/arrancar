import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DestinoDeMovimiento } from '../../dominio/costeo/destino-de-movimiento.js';
import type { AlmacenDelKardex } from '../puertos/almacen-del-kardex.js';
import type { RepositorioDeMetodos } from '../puertos/repositorio-de-metodos.js';

/** Lo de una entrada que a una fecha sigue sin factura; sin `movimientoId`, la entrada a la que le falta el precio. */
export interface LoSinFactura {
  entradaId: string;
  numero: number;
  fecha: string;
  proveedorId: string;
  proveedorNombre: string;
  numeroDeVale: string | null;
  bodegaNombre: string;
  movimientoId: string | null;
  articuloId: string | null;
  articuloNombre: string | null;
  unidadNombre: string | null;
  /** Diezmilésimas; cero sin precio. */
  cantidad: bigint;
  /** Centavos; cero sin precio. */
  monto: bigint;
}

export interface LecturasDeLoSinFactura {
  /** Lo pendiente al corte en las bodegas que el usuario ve, por proveedor y número de entrada. */
  alCorte(corte: string): Promise<LoSinFactura[]>;
  /** De esos documentos del kardex, el documento del módulo que los ordenó. */
  origenesDe(documentoIds: readonly string[]): Promise<Map<string, string>>;
}

/** Lo que de otros módulos sigue a medias a una fecha: su costo todavía no es gasto. */
export interface ProcesosDeOtrosModulos {
  /** De esos documentos de origen, los que a `fecha` seguían en proceso. */
  enProceso(operador: Operador, documentosDeOrigen: string[], fecha: string): Promise<Set<string>>;
}

export interface DependenciasDeLoSinFactura {
  unidadDeTrabajo: UnidadDeTrabajo;
  reloj: Reloj;
  sinFactura: LecturasDeLoSinFactura;
  almacen: Pick<AlmacenDelKardex, 'movimientosVigentes' | 'destinosDeMovimientos'>;
  metodos: Pick<RepositorioDeMetodos, 'listar'>;
  procesos: ProcesosDeOtrosModulos;
}

export type DestinosPorSalida = ReadonlyMap<string, DestinoDeMovimiento>;
