import type { LoAnotado } from '../../dominio/dias-de-cuadrilla/dias-sin-anotar.js';
import type { AsuetoDeLaEmpresa } from './puertos-de-dias.js';

export interface LecturaDeLoAnotado {
  grupoDePagoId: string;
  /** El período que se revisa. */
  desde: string;
  hasta: string;
  /** Desde cuándo se miran los días de antes: dicen quién es de cada cuadrilla y qué fines de semana se trabajan. */
  atras: string;
}

export interface ConsultasDeDiasSinAnotar {
  anotado(lectura: LecturaDeLoAnotado): Promise<LoAnotado>;
  asuetosDeLaEmpresa(localidadIds: string[]): Promise<AsuetoDeLaEmpresa[]>;
  /** El grupo de pago de una cuadrilla propia y abierta, si el usuario la ve. */
  grupoDeLaCuadrilla(cuadrillaId: string): Promise<string | null>;
  /** Las labores sin destino anotadas sin siembra en los días de ese grupo y período. */
  laboresSinDestino(lectura: Omit<LecturaDeLoAnotado, 'atras'>): Promise<{ id: string; nombre: string }[]>;
}
