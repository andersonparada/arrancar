import type { HechosDeLaMerma, SinMermaPor } from '../../dominio/merma.js';

/** Lo que la base dice de un artículo con porcentaje vigente en el conteo. */
export interface LecturaDeMerma extends HechosDeLaMerma {
  articuloId: string;
  /** El renglón del margen que aplica; nulo si se anuló después de calcular. */
  articuloDelMargenId: string | null;
  conteoAnteriorId: string | null;
  desde: Date | null;
  hasta: Date;
}

/** La constancia de un artículo, que se guarda con el ajuste. */
export interface CalculoDeMerma {
  articuloId: string;
  articuloDelMargenId: string;
  porcentaje: string;
  conteoAnteriorId: string | null;
  desde: Date | null;
  hasta: Date;
  vendido: bigint;
  falto: bigint;
  tope: bigint;
  sinMermaPor: SinMermaPor | null;
}

export interface RepositorioDeCalculosDeMerma {
  /** Los artículos del conteo cerrado que tienen un porcentaje vigente en su fecha, o que lo tuvieron. */
  delConteo(conteoId: string): Promise<LecturaDeMerma[]>;
  /** Los mismos de un ajuste ya calculado, leídos hoy con el renglón de margen que se guardó. */
  delAjuste(ajusteId: string): Promise<LecturaDeMerma[]>;
  guardar(ajusteId: string, calculos: readonly CalculoDeMerma[]): Promise<void>;
  actualizar(ajusteId: string, calculos: readonly CalculoDeMerma[]): Promise<void>;
}
