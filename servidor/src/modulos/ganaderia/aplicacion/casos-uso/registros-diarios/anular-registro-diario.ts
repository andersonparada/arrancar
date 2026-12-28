import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SolicitudDeAnulacion } from '../../dto/compra.dto.js';
import type { RegistroDiarioDto } from '../../dto/registro-diario.dto.js';
import { lotesBloqueados } from '../movimientos-de-lote/libro-del-lote.js';
import { anularRegistro } from './anulacion-de-un-registro.js';
import { registroExistente, type DependenciasDeRegistrosDiarios } from './dependencias-de-registros-diarios.js';
import { aDtoDeRegistro } from './muertes-de-la-captura.js';

export class AnularRegistroDiario {
  constructor(private readonly dependencias: DependenciasDeRegistrosDiarios) {}

  /**
   * @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve.
   * @throws LoteCerrado, PeriodoCerradoEnGanaderia, AnteriorAUnTraslado, CambioSinEfecto o MotivoMuyCorto.
   */
  ejecutar(
    operador: Operador,
    { registroId, solicitud }: { registroId: string; solicitud: SolicitudDeAnulacion },
  ): Promise<RegistroDiarioDto> {
    const { unidadDeTrabajo, registros, movimientos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { loteId } = (await registroExistente(registros, registroId)).instantanea();
      const [lote] = await lotesBloqueados(this.dependencias, [loteId]);
      lote!.exigirAbierto();
      // Se vuelve a leer con el lote ya bloqueado: otra anulación pudo ganar.
      const registro = await registroExistente(registros, registroId);
      await anularRegistro(this.dependencias, operador, { registro, motivo: solicitud.motivo });
      return aDtoDeRegistro(registro, await movimientos.delLote(loteId));
    });
  }
}
