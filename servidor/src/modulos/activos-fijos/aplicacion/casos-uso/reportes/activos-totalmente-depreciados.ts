import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { estaTotalmenteDepreciado } from '../../../dominio/reportes/cifras-de-libros.js';
import type { RevisionDeActivosDto } from '../../dto/reportes.dto.js';
import { corteDelReporte } from './corte-del-reporte.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';
import { filaDeRevision, type FiltroDeRevision } from './fila-de-revision.js';

/** «Activos totalmente depreciados en uso» (§13): siguen en uso con el libro contable en su valor residual; para revisar vidas útiles. */
export class ActivosTotalmenteDepreciados {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /** @throws SinMesCerrado o CorteSinCerrar si el corte no es un mes cerrado. */
  ejecutar(operador: Operador, filtro: FiltroDeRevision): Promise<RevisionDeActivosDto> {
    const { unidadDeTrabajo, cierres, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const corte = await corteDelReporte({ cierres, consultas }, filtro.corte);
      const activos = await consultas.activos({ corte, estado: 'en_uso', tiposDeRegistro: ['activo'] });
      const agotados = activos.filter((activo) => estaTotalmenteDepreciado(activo, activo.valorResidualCentavos));
      return {
        corte: corte.periodo,
        filas: agotados.map((activo) =>
          filaDeRevision(activo, activo.fechaDeInicioDeUso ?? activo.fechaDeAdquisicion, corte.periodo),
        ),
      };
    });
  }
}
