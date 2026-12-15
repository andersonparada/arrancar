import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cargaPorHectarea, unidadesAnimal } from '../../../dominio/carga-animal.js';
import type { PotreroDto } from '../../dto/potrero.dto.js';
import { fincasDelReporte, type DependenciasDeReportes, type ReporteDeGanaderia } from './dependencias-de-reportes.js';

export interface FiltroDeCargaAnimal {
  /** Por omisión, hoy. */
  fecha?: string | undefined;
  localidadId?: string | undefined;
}

export interface CargaDeUnaFinca {
  localidadId: string;
  localidadNombre: string;
  potreros: PotreroDto[];
  cabezas: number;
  unidadesAnimal: number;
  superficieUtilM2: number;
  /** UA por hectárea de toda la superficie útil medida de la finca; nula si ningún potrero la tiene. */
  cargaUaPorHa: number | null;
}

export interface CargaAnimalDto {
  fecha: string;
  fincas: CargaDeUnaFinca[];
  soloFincasAsignadas: boolean;
}

function deLaFinca(finca: { id: string; nombre: string }, todos: PotreroDto[]): CargaDeUnaFinca {
  const potreros = todos.filter((p) => p.localidadId === finca.id);
  const cabezas = potreros.reduce((suma, p) => suma + p.cabezas, 0);
  const unidades = Math.round(potreros.reduce((suma, p) => suma + p.unidadesAnimal, 0) * 100) / 100;
  const medidos = potreros.filter((p) => p.cargaUaPorHa !== null);
  const superficie = medidos.reduce((suma, p) => suma + Number(p.superficieUtilM2), 0);
  const unidadesMedidas = medidos.reduce((suma, p) => suma + p.unidadesAnimal, 0);
  return {
    ...{ localidadId: finca.id, localidadNombre: finca.nombre, potreros, cabezas, unidadesAnimal: unidades },
    superficieUtilM2: superficie,
    cargaUaPorHa: cargaPorHectarea(unidadesMedidas, superficie > 0 ? String(superficie) : null),
  };
}

/** Reporte «Carga animal» (§13): UA por hectárea por potrero y por finca a una fecha. */
export class CargaAnimalReporte implements ReporteDeGanaderia<FiltroDeCargaAnimal, CargaAnimalDto> {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  ejecutar(operador: Operador, filtro: FiltroDeCargaAnimal): Promise<CargaAnimalDto> {
    const { unidadDeTrabajo, reloj, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fecha = filtro.fecha ?? (await reloj.hoy(operador));
      const fincas = await fincasDelReporte(this.dependencias, filtro.localidadId);
      const potreros = await this.potrerosConCarga({ operador, fecha, fincas: new Set(fincas.keys()) });
      return {
        fecha,
        fincas: [...fincas.values()].map((f) => deLaFinca(f, potreros)),
        soloFincasAsignadas: await consultas.alcanceLimitado(),
      };
    });
  }

  /** Los potreros de las fincas del reporte con lo que tenían ese día; solo los activos o los que tuvieron cabezas. */
  private async potrerosConCarga(datos: {
    operador: Operador;
    fecha: string;
    fincas: Set<string>;
  }): Promise<PotreroDto[]> {
    const { potreros, configuracion } = this.dependencias;
    const kg = await configuracion.kgPorUnidadAnimal(datos.operador);
    const conCarga: PotreroDto[] = [];
    for (const fila of (await potreros.listar()).filter((p) => datos.fincas.has(p.localidadId))) {
      const grupos = await potreros.gruposEnFecha(fila.parcelaId, datos.fecha);
      const { cabezas, unidadesAnimal: unidades } = unidadesAnimal({ grupos, kgPorUnidadAnimal: kg });
      const cargaUaPorHa = cargaPorHectarea(unidades, fila.superficieUtilM2);
      if (cabezas > 0 || fila.activo) conCarga.push({ ...fila, cabezas, unidadesAnimal: unidades, cargaUaPorHa });
    }
    return conCarga;
  }
}
