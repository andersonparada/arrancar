import type { LocalidadParaElegirDto, ParcelaParaSembrarDto } from '../dto/catalogos.dto.js';

/** Lo de Empresas y Parcelas que Cultivos ofrece para elegir; corre dentro de la unidad de trabajo de quien llama. */
export interface ConsultasDeReferenciasDeSiembra {
  /** Las localidades activas que el operador ve (la seguridad por localidad oculta las demás), por nombre. */
  localidades(): Promise<LocalidadParaElegirDto[]>;
  /** Las parcelas activas que el operador ve, por código. */
  parcelas(): Promise<ParcelaParaSembrarDto[]>;
}
