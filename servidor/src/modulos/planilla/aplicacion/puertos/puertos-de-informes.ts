import type { DatosDeInforme } from '../../dominio/embargos/informe.js';
import type { UbicacionDeOrden } from './puertos-de-embargos.js';

export interface InformeAlJuzgado extends DatosDeInforme {
  id: string;
  descuentoId: string;
  estado: 'vigente' | 'anulado';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
}

export interface RepositorioDeInformes {
  agregar(informe: InformeAlJuzgado, ubicacion: UbicacionDeOrden): Promise<void>;
  /** Con la fila bloqueada hasta el final de la transacción. */
  bloquear(informeId: string): Promise<InformeAlJuzgado | null>;
  /** Los de la orden, también los anulados, el más reciente primero. */
  deLaOrden(descuentoId: string): Promise<InformeAlJuzgado[]>;
  anotarAcuse(informeId: string, acuse: string): Promise<void>;
  anular(informeId: string, anulacion: { fecha: string; motivo: string }): Promise<void>;
  /** ¿La orden retiene, o dejó de retener, en esa planilla ya aprobada? */
  estaEnLaPlanilla(descuentoId: string, planillaId: string): Promise<boolean>;
}
