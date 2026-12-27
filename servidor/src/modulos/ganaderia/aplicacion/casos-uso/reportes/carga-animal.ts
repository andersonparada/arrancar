import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CabezasDePotrero } from '../../../dominio/cabezas-del-hato.js';
import type { Especie } from '../../../dominio/especies.js';
import { cargaPorHectarea, unidadesAnimal } from '../../../dominio/carga-animal.js';
import type { PotreroDto } from '../../dto/potrero.dto.js';
import { fincasDelReporte, type DependenciasDeReportes, type ReporteDeGanaderia } from './dependencias-de-reportes.js';

export interface FiltroDeCargaAnimal {
  /** Por omisión, hoy. */
  fecha?: string | undefined;
  localidadId?: string | undefined;
  /** Solo los animales de esa especie. */
  especie?: Especie | undefined;
}

/** Un potrero con su carga a la fecha y las especies que la forman. */
export interface PotreroConCarga extends Omit<PotreroDto, 'dePastoreo'> {
  especies: Especie[];
}

export interface CargaDeUnaFinca {
  localidadId: string;
  localidadNombre: string;
  potreros: PotreroConCarga[];
  /** Las especies que cargan los potreros de la finca. */
  especies: Especie[];
  cabezas: number;
  unidadesAnimal: number;
  superficieUtilM2: number;
  /** Cabezas de lotes que pastan y no entran en la carga: los lotes no tienen potrero. */
  cabezasEnLotes: number;
  /** UA por hectárea de toda la superficie útil medida de la finca; nula si ningún potrero la tiene. */
  cargaUaPorHa: number | null;
}

export interface CargaAnimalDto {
  fecha: string;
  fincas: CargaDeUnaFinca[];
  soloFincasAsignadas: boolean;
}

/** Las especies que no pastan no hacen falta en la cuenta de la carga. */
const NO_PASTAN: ReadonlySet<Especie> = new Set<Especie>(['porcino', 'ave']);

function deLaFinca(
  finca: { id: string; nombre: string },
  todos: PotreroConCarga[],
): Omit<CargaDeUnaFinca, 'cabezasEnLotes'> {
  const potreros = todos.filter((p) => p.localidadId === finca.id);
  const cabezas = potreros.reduce((suma, p) => suma + p.cabezas, 0);
  const unidades = Math.round(potreros.reduce((suma, p) => suma + p.unidadesAnimal, 0) * 100) / 100;
  const medidos = potreros.filter((p) => p.cargaUaPorHa !== null);
  const superficie = medidos.reduce((suma, p) => suma + Number(p.superficieUtilM2), 0);
  const unidadesMedidas = medidos.reduce((suma, p) => suma + p.unidadesAnimal, 0);
  return {
    ...{ localidadId: finca.id, localidadNombre: finca.nombre, potreros, cabezas, unidadesAnimal: unidades },
    especies: [...new Set(potreros.flatMap((p) => p.especies))].sort(),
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
      const potreros = await this.potrerosConCarga({
        ...{ operador, fecha, especie: filtro.especie },
        fincas: new Set(fincas.keys()),
      });
      const conLotes: CargaDeUnaFinca[] = [];
      for (const finca of fincas.values()) {
        const cabezasEnLotes = await this.cabezasEnLotes(finca.id, fecha, filtro.especie);
        conLotes.push({ ...deLaFinca(finca, potreros), cabezasEnLotes });
      }
      return {
        fecha,
        fincas: conLotes,
        soloFincasAsignadas: await consultas.alcanceLimitado(),
      };
    });
  }

  private async cabezasEnLotes(localidadId: string, fecha: string, especie?: Especie): Promise<number> {
    const filas = await this.dependencias.hato.deLaFinca(localidadId, fecha);
    return filas
      .filter((f) => f.loteId !== null && !NO_PASTAN.has(f.especie) && (!especie || f.especie === especie))
      .reduce((suma, f) => suma + f.cabezas, 0);
  }

  /**
   * Los potreros de las fincas del reporte con lo que tenían ese día, leído por el puerto de cabezas del hato (con las
   * ubicaciones de ese día, no las de hoy); solo los activos o los que tuvieron cabezas.
   */
  private async potrerosConCarga(datos: {
    operador: Operador;
    fecha: string;
    fincas: Set<string>;
    especie?: Especie | undefined;
  }): Promise<PotreroConCarga[]> {
    const { potreros, configuracion, hato } = this.dependencias;
    const kg = await configuracion.kgPorUnidadAnimal(datos.operador);
    const cabezasDelDia = (await hato.cabezasPorPotreroEn(datos.fecha)).filter(
      (c) => datos.fincas.has(c.localidadId) && (!datos.especie || c.especie === datos.especie),
    );
    const conCarga: PotreroConCarga[] = [];
    for (const fila of (await potreros.listar()).filter((p) => datos.fincas.has(p.localidadId))) {
      const delPotrero = cabezasDelDia.filter((c) => c.parcelaId === fila.parcelaId);
      const { cabezas, unidadesAnimal: unidades } = unidadesAnimal({
        grupos: comoGrupos(delPotrero),
        kgPorUnidadAnimal: kg,
      });
      const cargaUaPorHa = cargaPorHectarea(unidades, fila.superficieUtilM2);
      const especies = [...new Set(delPotrero.map((c) => c.especie))].sort();
      if (cabezas > 0 || fila.activo)
        conCarga.push({ ...fila, cabezas, unidadesAnimal: unidades, cargaUaPorHa, especies });
    }
    return conCarga;
  }
}

const comoGrupos = (cabezas: CabezasDePotrero[]) =>
  cabezas.map(({ especie, categoria, cabezas: cuantas, pesoKg }) => ({ especie, categoria, cabezas: cuantas, pesoKg }));
