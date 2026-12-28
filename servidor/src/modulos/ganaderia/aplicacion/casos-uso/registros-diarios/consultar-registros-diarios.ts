import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RegistroDiarioDto, ResumenDelDiaDto } from '../../dto/registro-diario.dto.js';
import { loteExistente } from '../lotes/dependencias-de-lotes.js';
import type { DependenciasDeRegistrosDiarios } from './dependencias-de-registros-diarios.js';
import { aDtoDeRegistro } from './muertes-de-la-captura.js';

export class ListarRegistrosDiarios {
  constructor(private readonly dependencias: DependenciasDeRegistrosDiarios) {}

  /** @throws RecursoNoEncontrado si el lote no existe o es de una finca que el operador no ve. */
  ejecutar(operador: Operador, loteId: string): Promise<RegistroDiarioDto[]> {
    const { unidadDeTrabajo, lotes, registros, movimientos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await loteExistente(lotes, loteId);
      const libro = await movimientos.delLote(loteId);
      return (await registros.delLote(loteId)).map((registro) => aDtoDeRegistro(registro, libro));
    });
  }
}

/** Lo de un día por lote, para decir en la lista cuáles faltan por anotar. */
export class ResumirRegistrosDelDia {
  constructor(private readonly dependencias: DependenciasDeRegistrosDiarios) {}

  ejecutar(operador: Operador, fecha: string | undefined): Promise<ResumenDelDiaDto[]> {
    const { unidadDeTrabajo, registros, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      registros.resumenDelDia(fecha ?? (await reloj.hoy(operador))),
    );
  }
}
