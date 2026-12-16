import type { BodegaParaCosecharDto, UltimaBodegaDeCosechaDto } from '../dto/catalogos.dto.js';

/** Las bodegas que quien cosecha puede elegir; corre dentro de la unidad de trabajo de quien llama. */
export interface ConsultasDeBodegasParaCosechar {
  /** Las bodegas activas que el operador ve (la RLS de Inventarios limita a su alcance), por nombre; sin existencias ni costos. */
  bodegas(): Promise<BodegaParaCosecharDto[]>;
  /** La bodega de la última cosecha vigente de cada ciclo y producto que registró el usuario. */
  ultimasDelUsuario(usuarioId: string): Promise<UltimaBodegaDeCosechaDto[]>;
}
