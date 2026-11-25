import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { agruparPor } from '../../../dominio/reportes/agrupar-por.js';
import type {
  BienDeResponsivaDto,
  ResponsivaDeUnResponsableDto,
  ResponsivaPorResponsableDto,
} from '../../dto/reportes-de-bienes-de-uso.dto.js';
import type { FilaDeActivoParaReporte } from '../../puertos/consultas-de-reportes.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

export interface FiltroDeResponsiva {
  /** Parte del nombre del responsable (texto). */
  responsable?: string;
  /** El responsable que es usuario del sistema. */
  responsableUsuarioId?: string;
  localidadId?: string;
}

function bienDeResponsiva(activo: FilaDeActivoParaReporte): BienDeResponsivaDto {
  return {
    ...{ activoId: activo.id, codigo: activo.codigo, descripcion: activo.descripcion },
    ...{ numeroDeSerie: activo.numeroDeSerie, placa: activo.placa, cantidad: activo.cantidad },
    ...{ localidadNombre: activo.localidadNombre, departamentoNombre: activo.departamentoNombre },
    fechaDeEntrega: activo.ultimoTraslado,
  };
}

/** Un bloque por responsable, en orden alfabético; los bienes sin responsable no tienen a quién firmarle. */
function porResponsable(activos: readonly FilaDeActivoParaReporte[]): ResponsivaDeUnResponsableDto[] {
  const grupos = agruparPor(
    activos.filter((activo) => activo.responsable),
    (activo) => activo.responsable ?? '',
  );
  return [...grupos]
    .sort(([a], [b]) => a.localeCompare(b, 'es'))
    .map(([responsable, bienes]) => ({
      responsable,
      bienes: bienes.map(bienDeResponsiva),
      totalDeUnidades: bienes.reduce((suma, bien) => suma + bien.cantidad, 0),
    }));
}

/** «Responsiva por responsable» (AFI, §13): todo lo que cada persona tiene a su cargo, para firmar. */
export class ResponsivaPorResponsable {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /** Sin bienes en la bodega ni dados de baja: la bodega no tiene quién firme. El título es `nombre_de_responsiva`. */
  ejecutar(operador: Operador, filtro: FiltroDeResponsiva): Promise<ResponsivaPorResponsableDto> {
    const { unidadDeTrabajo, consultas, reloj, nombreDeResponsiva } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const activos = await consultas.activos({ ...filtro, corte: null });
      return {
        titulo: await nombreDeResponsiva.paraEmpresa(operador),
        fecha: await reloj.hoy(operador),
        responsables: porResponsable(activos.filter((activo) => !activo.enBodega)),
      };
    });
  }
}
