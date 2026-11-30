import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { agruparPor } from '../../../dominio/reportes/agrupar-por.js';
import type { EstadoDeActivo } from '../../../dominio/tipos-de-activo.js';
import type { FilaDeRegistroDto, RegistroDeActivosDto } from '../../dto/reportes.dto.js';
import type { FilaDeActivoParaReporte } from '../../puertos/consultas-de-reportes.js';
import { corteDelReporte } from './corte-del-reporte.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';
import { sumasDeLibros } from './sumas-de-libros.js';

export interface FiltroDeRegistro {
  /** El mes de corte (`aaaa-mm-01`); sin él, el último mes cerrado. */
  corte?: string;
  claseId?: string;
  localidadId?: string;
  estado?: EstadoDeActivo;
}

function filaDeRegistro(activo: FilaDeActivoParaReporte): FilaDeRegistroDto {
  const { id, codigo, descripcion, claseNombre, estado, fechaDeAdquisicion, fechaDeInicioDeUso } = activo;
  return {
    ...{ activoId: id, codigo, descripcion, claseNombre, estado, fechaDeAdquisicion, fechaDeInicioDeUso },
    ...{ documentoDeOrigen: activo.documentoDeOrigen, proveedor: activo.proveedor },
    ...{ localidadNombre: activo.localidadNombre, departamentoNombre: activo.departamentoNombre },
    responsable: activo.responsable,
    ...sumasDeLibros([activo]),
  };
}

function totalesPorClase(activos: readonly FilaDeActivoParaReporte[]) {
  const porClase = agruparPor(activos, (activo) => activo.claseNombre);
  return [...porClase]
    .sort(([a], [b]) => a.localeCompare(b, 'es'))
    .map(([clase, filas]) => ({ clase, ...sumasDeLibros(filas) }));
}

/** «Registro de activos fijos» (§13): el auxiliar por activo y clase al mes de corte; es el que cuadra con el mayor. */
export class RegistroDeActivos {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /**
   * Solo activos del balance (los bienes de control no tienen libros).
   * @throws SinMesCerrado o CorteSinCerrar si el corte no es un mes cerrado.
   */
  ejecutar(operador: Operador, filtro: FiltroDeRegistro): Promise<RegistroDeActivosDto> {
    const { unidadDeTrabajo, cierres, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const corte = await corteDelReporte({ cierres, consultas }, filtro.corte);
      const { corte: _pedido, ...criterios } = filtro;
      const activos = await consultas.activos({ ...criterios, corte, tiposDeRegistro: ['activo'] });
      return {
        corte: corte.periodo,
        filas: activos.map(filaDeRegistro),
        totalesPorClase: totalesPorClase(activos),
        total: sumasDeLibros(activos),
      };
    });
  }
}
