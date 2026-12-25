import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PendientesDeDiasDto } from '../../dto/pendientes-de-dias.dto.js';
import type { ConsultasDePendientes } from '../../puertos/puertos-de-atencion.js';
import type { PoliticasDeLaPlanilla } from '../../puertos/puertos-de-calculo.js';
import { conHorasPorRecargar, type DependenciasDeHoras } from './horas-por-recargar.js';

export class ListarPendientesDeDias {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      pendientesDeDias: ConsultasDePendientes;
      consultas: DependenciasDeHoras['consultas'];
      aprobacion: Pick<PoliticasDeLaPlanilla, 'paraAprobar'>;
    },
  ) {}

  /** Los precios que faltan y lo que hay por completar o atender, solo de lo que el usuario ve. */
  ejecutar(operador: Operador): Promise<PendientesDeDiasDto> {
    const { unidadDeTrabajo, pendientesDeDias, aprobacion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      precios: await pendientesDeDias.precios(),
      porAtender: await conHorasPorRecargar(this.dependencias, await pendientesDeDias.porAtender()),
      quienAtiendeNoAprueba: !(await aprobacion.paraAprobar(operador)).mismaPersona,
    }));
  }
}
