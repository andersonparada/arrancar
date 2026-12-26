import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PoliticasDelDiaCorto } from '../../puertos/politicas-del-dia-corto.js';
import type { ConsultasDeDias } from '../../puertos/puertos-de-dias.js';
import type { PendientesDeDiasDto } from '../../dto/pendientes-de-dias.dto.js';
import type { ConsultasDePendientes } from '../../puertos/puertos-de-atencion.js';
import type { PoliticasDeLaPlanilla } from '../../puertos/puertos-de-calculo.js';
import { conLaSemana } from './horas-de-la-semana.js';
import { conHorasPorRecargar, type DependenciasDeHoras } from './horas-por-recargar.js';

export class ListarPendientesDeDias {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      pendientesDeDias: ConsultasDePendientes;
      consultas: DependenciasDeHoras['consultas'] & Pick<ConsultasDeDias, 'jornadasOrdinarias'>;
      delDiaCorto: Pick<PoliticasDelDiaCorto, 'extraDesdeElLimite' | 'limiteSemanal'>;
      aprobacion: Pick<PoliticasDeLaPlanilla, 'paraAprobar'>;
    },
  ) {}

  /** Los precios que faltan y lo que hay por completar o atender, solo de lo que el usuario ve. */
  ejecutar(operador: Operador): Promise<PendientesDeDiasDto> {
    const { unidadDeTrabajo, pendientesDeDias, aprobacion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      precios: await pendientesDeDias.precios(),
      porAtender: await this.porAtender(operador),
      quienAtiendeNoAprueba: !(await aprobacion.paraAprobar(operador)).mismaPersona,
    }));
  }

  private async porAtender(operador: Operador) {
    const pendientes = await this.dependencias.pendientesDeDias.porAtender();
    const conRecargo = await conHorasPorRecargar(this.dependencias, pendientes);
    return conLaSemana(this.dependencias, operador, conRecargo);
  }
}
