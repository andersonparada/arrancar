import type { LigaDeMovimiento } from '../../core/contratos/bancos-movimientos-ligados.contratos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { contextoEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CambioDeMovimiento } from '../../core/contratos/bancos.contratos.js';
import type { Mediador } from '../../core/mediador/aplicacion/mediador.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type {
  LigasDeMovimientos,
  LigasDeUnMovimiento,
  MovimientoPorConsultar,
} from '../aplicacion/puertos/ligas-de-movimientos.js';
import type { ModulosDeOrigen } from '../aplicacion/puertos/modulos-de-origen.js';
import { ModulosDeOrigenEnModulosActivos } from './modulos-de-origen-en-modulos-activos.js';

/** Lo que Bancos deja de ofrecer de una nota marcada para un módulo apagado: nadie puede revisar el cambio. */
const SIN_EL_MODULO_QUE_LA_MARCO: readonly CambioDeMovimiento[] = [
  'anular',
  'corregir',
  'desmarcar',
  'eliminar',
  'reclasificar',
];

interface Reunido {
  impide: CambioDeMovimiento[];
  ligas: LigaDeMovimiento[];
}

function reunidoDe(reunidos: Map<string, Reunido>, movimientoId: string): Reunido {
  const reunido = reunidos.get(movimientoId) ?? { impide: [], ligas: [] };
  reunidos.set(movimientoId, reunido);
  return reunido;
}

/** Manda lo vigente: lo ya anulado solo se menciona si no queda nada vigente. */
function sinLoQueSobra({ impide, ligas }: Reunido): LigasDeUnMovimiento {
  const vigentes = ligas.filter(({ situacion }) => situacion !== 'anulada');
  return { impide, ligas: vigentes.length > 0 ? vigentes : ligas };
}

/**
 * Pregunta `bancos.movimientos_ligados` a todos los módulos, apagados incluidos, y suma las notas marcadas para un
 * módulo apagado (las que hoy se rechazan con `modulo_de_origen_inactivo`). Corre dentro de la unidad de trabajo de la
 * consulta: Bancos no importa a ningún módulo.
 */
export class LigasDeMovimientosEnMediador implements LigasDeMovimientos {
  constructor(
    private readonly preguntas: Pick<Mediador, 'preguntarATodosLosInstalados'> = mediador,
    private readonly modulosDeOrigen: Pick<ModulosDeOrigen, 'estaActivo'> = new ModulosDeOrigenEnModulosActivos(
      new ModulosActivosDeLaCuentaEnRegistro(),
    ),
  ) {}

  async de(movimientos: readonly MovimientoPorConsultar[]): Promise<ReadonlyMap<string, LigasDeUnMovimiento>> {
    const reunidos = new Map<string, Reunido>();
    if (movimientos.length === 0) return reunidos;
    const operador: Operador = { ...contextoEnCurso(), esSuperacceso: false };
    for (const { movimientoId, impide, liga } of await this.ligados(operador, movimientos)) {
      const reunido = reunidoDe(reunidos, movimientoId);
      reunido.impide.push(...impide);
      reunido.ligas.push(liga);
    }
    for (const id of await this.marcadasSinModulo(operador, movimientos)) {
      reunidoDe(reunidos, id).impide.push(...SIN_EL_MODULO_QUE_LA_MARCO);
    }
    return new Map([...reunidos].map(([id, reunido]) => [id, sinLoQueSobra(reunido)]));
  }

  /** Lo que responden los módulos, apagados incluidos. */
  private async ligados(operador: Operador, movimientos: readonly MovimientoPorConsultar[]) {
    const respuestas = await this.preguntas.preguntarATodosLosInstalados(operador, 'bancos.movimientos_ligados', {
      movimientoIds: movimientos.map(({ id }) => id),
    });
    return respuestas.flatMap(({ respuesta }) => respuesta);
  }

  /** Los ids de las notas cuyo módulo que las marcó está apagado; cada módulo se consulta una vez. */
  private async marcadasSinModulo(operador: Operador, movimientos: readonly MovimientoPorConsultar[]) {
    const apagados = new Set<string>();
    for (const modulo of new Set(movimientos.map(({ marcadaParaModulo }) => marcadaParaModulo))) {
      if (modulo && !(await this.modulosDeOrigen.estaActivo(operador, modulo))) apagados.add(modulo);
    }
    return movimientos.filter(({ marcadaParaModulo }) => apagados.has(marcadaParaModulo ?? '')).map(({ id }) => id);
  }
}
