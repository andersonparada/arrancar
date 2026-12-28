import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { GoceCalculadoDto, SolicitudDeGoce } from '../../dto/goce.dto.js';
import type { GocePreparado, PreparadorDeGoce } from '../../preparador-de-goce.js';

export interface PeticionDeGoce {
  solicitud: SolicitudDeGoce;
  vista: { verMontos: boolean };
}

/** Sin `planilla.montos.ver` no van ni el pago ni los avisos que dicen cifras. */
export const segunLaVista = (
  { goce, avisosDelPago }: GocePreparado,
  { verMontos }: PeticionDeGoce['vista'],
): GoceCalculadoDto => (verMontos ? { ...goce, avisos: [...goce.avisos, ...avisosDelPago] } : { ...goce, pago: null });

/** Muestra lo que daría un goce, sin guardarlo. */
export class CalcularGoce {
  constructor(
    private readonly unidadDeTrabajo: UnidadDeTrabajo,
    private readonly preparador: Pick<PreparadorDeGoce, 'preparar'>,
  ) {}

  /** @throws TrabajadorSinCondicionEnLaFecha o GoceInvalido. */
  ejecutar(operador: Operador, { solicitud, vista }: PeticionDeGoce): Promise<GoceCalculadoDto> {
    return this.unidadDeTrabajo.ejecutar(operador, async () =>
      segunLaVista(await this.preparador.preparar(operador, solicitud), vista),
    );
  }
}
