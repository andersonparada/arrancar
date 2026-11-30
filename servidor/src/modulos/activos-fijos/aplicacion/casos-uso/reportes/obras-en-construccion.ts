import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RevisionDeActivosDto } from '../../dto/reportes.dto.js';
import { corteDelReporte } from './corte-del-reporte.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';
import { filaDeRevision, type FiltroDeRevision } from './fila-de-revision.js';

/** «Obras en construcción» (§13): los activos del balance que todavía no se ponen en uso, los más viejos primero. */
export class ObrasEnConstruccion {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /** @throws SinMesCerrado o CorteSinCerrar si el corte no es un mes cerrado. */
  ejecutar(operador: Operador, filtro: FiltroDeRevision): Promise<RevisionDeActivosDto> {
    const { unidadDeTrabajo, cierres, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const corte = await corteDelReporte({ cierres, consultas }, filtro.corte);
      const obras = await consultas.activos({ corte, estado: 'en_construccion', tiposDeRegistro: ['activo'] });
      const filas = obras.map((obra) => filaDeRevision(obra, obra.fechaDeAdquisicion, corte.periodo));
      return { corte: corte.periodo, filas: filas.sort((a, b) => b.mesesDeAntiguedad - a.mesesDeAntiguedad) };
    });
  }
}
