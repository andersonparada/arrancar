import { DatoInvalido } from '../../../../core/compartido/dominio/errores.js';
import type { VistaDeCuadrilla } from '../../dto/cuadrilla.dto.js';
import type {
  AsistenteDeJornadaDto,
  FiltroDeJornadas,
  JornadaDeCuadrillaDto,
  ListaDeJornadasDto,
  OpcionesDeJornada,
} from '../../dto/jornada-de-cuadrilla.dto.js';
import { proyectarMontosDeJornada } from '../../proyector-de-cuadrillas.js';
import type { DependenciasDeJornadas, Operador } from './dependencias-de-jornadas.js';
import { totalesDeJornadas } from './totales-de-jornadas.js';

const DIAS_POR_OMISION = 31;
const DIAS_MAXIMOS = 366;
const MILISEGUNDOS_POR_DIA = 86_400_000;

class RangoDeJornadasInvalido extends DatoInvalido {
  readonly codigo = 'rango_de_jornadas_invalido';

  constructor() {
    super(`Pida a lo sumo ${DIAS_MAXIMOS} días, con la fecha inicial antes de la final.`, { campo: 'desde' });
  }
}

/** Los asistentes y, si el reparto tiene personas que no ve, cuántas son. */
export function conAsistentes(jornada: JornadaDeCuadrillaDto, asistentes: AsistenteDeJornadaDto[]) {
  const faltan = jornada.repartidaEn === null ? 0 : jornada.personas - asistentes.length;
  return { asistentes, asistentesQueNoVe: Math.max(faltan, 0) };
}

const restarDias = (fecha: string, dias: number) =>
  new Date(Date.parse(fecha) - dias * MILISEGUNDOS_POR_DIA).toISOString().slice(0, 10);

/** Sin fechas, los últimos 31 días. @throws RangoDeJornadasInvalido */
function conRango(filtro: FiltroDeJornadas, hoy: string): FiltroDeJornadas {
  const hasta = filtro.hasta ?? hoy;
  const desde = filtro.desde ?? restarDias(hasta, DIAS_POR_OMISION - 1);
  const dias = (Date.parse(hasta) - Date.parse(desde)) / MILISEGUNDOS_POR_DIA;
  if (dias < 0 || dias >= DIAS_MAXIMOS) throw new RangoDeJornadasInvalido();
  return { ...filtro, desde, hasta };
}

export class ListarJornadas {
  constructor(private readonly dependencias: DependenciasDeJornadas) {}

  /** Las que falta repartir primero. @throws DatoInvalido si el rango pasa de 366 días. */
  ejecutar(operador: Operador, filtro: FiltroDeJornadas, vista: VistaDeCuadrilla): Promise<ListaDeJornadasDto> {
    const { unidadDeTrabajo, consultas, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const lista = await consultas.listar(conRango(filtro, await reloj.hoy(operador)));
      const jornadas = lista.map((jornada) => proyectarMontosDeJornada(jornada, vista));
      return { jornadas, totales: totalesDeJornadas(jornadas) };
    });
  }
}

export class ObtenerJornada {
  constructor(private readonly dependencias: DependenciasDeJornadas) {}

  /** Con sus asistentes vigentes. @throws RecursoNoEncontrado */
  ejecutar(operador: Operador, jornadaId: string, vista: VistaDeCuadrilla): Promise<JornadaDeCuadrillaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const jornada = await consultas.obtener(jornadaId);
      const asistentes = await consultas.asistentes(jornadaId);
      return { ...proyectarMontosDeJornada(jornada, vista), ...conAsistentes(jornada, asistentes) };
    });
  }
}

export class OpcionesParaAnotarJornada {
  constructor(private readonly dependencias: DependenciasDeJornadas) {}

  ejecutar(operador: Operador): Promise<OpcionesDeJornada> {
    const { unidadDeTrabajo, consultas, politicas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      ...(await consultas.opciones()),
      jornadasEnOtraLocalidad: await politicas.jornadasEnOtraLocalidad(operador),
      repartoDeUnidades: await politicas.repartoDeUnidades(operador),
      mixtoConTareas: await politicas.mixtoConTareas(operador),
    }));
  }
}
