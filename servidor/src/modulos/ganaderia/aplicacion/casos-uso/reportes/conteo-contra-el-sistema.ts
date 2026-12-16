import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Propiedad } from '../../../dominio/datos-del-animal.js';
import { claseDeDiferencia, type ClaseDeDiferencia } from '../../../dominio/diferencias-de-conteo.js';
import type { Especie } from '../../../dominio/especies.js';
import type { FaltanteDelConteoDto, FichaDeConteoDto } from '../../dto/conteo.dto.js';
import type { PermisosDelOperador } from '../../puertos/eventos-de-jornadas.js';
import type { ReporteDeGanaderia } from './dependencias-de-reportes.js';

export interface FiltroDeConteoContraElSistema {
  /** Un conteo cerrado; o, sin él, la finca y la fecha del conteo cerrado más reciente de ese día. */
  conteoId?: string | undefined;
  localidadId?: string | undefined;
  fecha?: string | undefined;
  /** Solo las líneas y los faltantes de esta especie; sin ella, todas las del conteo (el conteo se hace por corral y especie). */
  especie?: Especie | undefined;
}

/** Por especie, categoría y propiedad (los potreros se suman): contadas, en el sistema y la diferencia. */
export interface CorteDelConteo {
  especie: Especie;
  categoria: string;
  propiedad: Propiedad;
  cabezasContadas: number;
  cabezasEnSistema: number;
  diferencia: number;
  clase: ClaseDeDiferencia;
}

export interface ConteoContraElSistemaDto {
  conteo: FichaDeConteoDto;
  cortes: CorteDelConteo[];
  /** Con conteo por arete: los animales que el sistema tenía ese día y no se vieron; confirman o no como bajas. */
  faltantes: FaltanteDelConteoDto[];
}

/** Lo que el reporte pide a los casos de uso del conteo (cada uno abre su propia transacción). */
export interface LecturasDeConteos {
  listar: {
    ejecutar(
      operador: Operador,
      filtro: { localidadId?: string; estado?: 'cerrado'; desde?: string; hasta?: string },
    ): Promise<{ id: string }[]>;
  };
  obtener: { ejecutar(operador: Operador, conteoId: string): Promise<FichaDeConteoDto> };
  faltantes: { ejecutar(operador: Operador, conteoId: string): Promise<FaltanteDelConteoDto[]> };
}

function cortesDe(conteo: FichaDeConteoDto): CorteDelConteo[] {
  const sumas = new Map<string, CorteDelConteo>();
  for (const linea of conteo.lineas) {
    const llave = [linea.especie, linea.categoria, linea.propiedad].join('|');
    const antes = sumas.get(llave);
    const contadas = (antes?.cabezasContadas ?? 0) + linea.cabezasContadas;
    const enSistema = (antes?.cabezasEnSistema ?? 0) + (linea.cabezasEnSistema ?? 0);
    const { especie, categoria, propiedad } = linea;
    sumas.set(llave, {
      ...{ especie, categoria, propiedad, cabezasContadas: contadas, cabezasEnSistema: enSistema },
      diferencia: contadas - enSistema,
      clase: claseDeDiferencia(contadas - enSistema),
    });
  }
  return [...sumas.values()].sort(
    (a, b) => a.especie.localeCompare(b.especie) || a.categoria.localeCompare(b.categoria),
  );
}

/** Deja de la ficha solo las líneas de la especie y vuelve a sumar sus totales. */
function fichaDeLaEspecie(conteo: FichaDeConteoDto, especie: Especie | undefined): FichaDeConteoDto {
  if (especie === undefined) return conteo;
  const lineas = conteo.lineas.filter((linea) => linea.especie === especie);
  const enSistema = lineas.reduce((suma, linea) => suma + (linea.cabezasEnSistema ?? 0), 0);
  const totalContadas = lineas.reduce((suma, linea) => suma + linea.cabezasContadas, 0);
  return { ...conteo, lineas, totalContadas, totalEnSistema: conteo.totalEnSistema === null ? null : enSistema };
}

/**
 * Reporte «Conteo contra el sistema» (§13): por categoría, contadas contra la foto del sistema fijada al cerrar. Entrega
 * la ficha del conteo y los aretes que faltaron, así que pide también `ganaderia.conteos.ver` (como el kárdex pide el `.ver`
 * de cada sección).
 */
export class ConteoContraElSistemaReporte implements ReporteDeGanaderia<
  FiltroDeConteoContraElSistema,
  ConteoContraElSistemaDto
> {
  constructor(
    private readonly conteos: LecturasDeConteos,
    private readonly permisos: PermisosDelOperador,
  ) {}

  /**
   * @throws AccesoDenegado si no tiene `ganaderia.conteos.ver`.
   * @throws RecursoNoEncontrado si no hay un conteo cerrado que cumpla el filtro, o no se ve.
   */
  async ejecutar(operador: Operador, filtro: FiltroDeConteoContraElSistema): Promise<ConteoContraElSistemaDto> {
    if (!(await this.permisos.tiene(operador, 'ganaderia.conteos.ver'))) throw new AccesoDenegado();
    const conteoId = filtro.conteoId ?? (await this.elDelDia(operador, filtro));
    const completo = await this.conteos.obtener.ejecutar(operador, conteoId);
    if (completo.estado !== 'cerrado') throw new RecursoNoEncontrado('El conteo cerrado');
    const conteo = fichaDeLaEspecie(completo, filtro.especie);
    const todos = completo.animalesContados > 0 ? await this.conteos.faltantes.ejecutar(operador, conteoId) : [];
    const faltantes = todos.filter((faltante) => filtro.especie === undefined || faltante.especie === filtro.especie);
    return { conteo, cortes: cortesDe(conteo), faltantes };
  }

  private async elDelDia(operador: Operador, { localidadId, fecha }: FiltroDeConteoContraElSistema): Promise<string> {
    const [conteo] = await this.conteos.listar.ejecutar(operador, {
      ...(localidadId ? { localidadId } : {}),
      estado: 'cerrado',
      ...(fecha ? { desde: fecha, hasta: fecha } : {}),
    });
    if (!conteo) throw new RecursoNoEncontrado('El conteo cerrado');
    return conteo.id;
  }
}
