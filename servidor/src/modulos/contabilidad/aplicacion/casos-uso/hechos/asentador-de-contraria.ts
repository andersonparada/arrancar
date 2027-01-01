import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { REAPERTURA_DE_ANTICIPO } from '../../../dominio/hechos/anulaciones-de-lo-recogido.js';
import {
  partidaContraria,
  type CandidataDeContraria,
  type LoQueSeInformo,
} from '../../../dominio/hechos/partida-contraria.js';
import { netasPorCuenta } from '../../../dominio/hechos/netas-por-cuenta.js';
import type { EventoParaRegla, LineaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { Partida } from '../../../dominio/partida.js';
import type { Anulando } from './anulacion-de-lo-recogido.js';
import type { AnulacionDeLoRecogidoPorRevisar } from '../../../dominio/hechos/errores-de-hechos.js';
import { CanceladorDePartidas } from './cancelador-de-partidas.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { CuentasDeLaApertura } from './cuentas-de-la-apertura.js';
import { GeneradorDePartida } from './generador-de-partida.js';
import { esLaNotaNuevaDe } from './lo-posterior-de-la-nota.js';
import { vigentesDelMomento } from './partidas-del-momento.js';

export interface PorAnular extends Anulando {
  /** El día de la anulación, nunca antes del inicio contable. */
  fecha: string;
  porRevisar: () => AnulacionDeLoRecogidoPorRevisar;
}

/** Lo que la contraria dice y de qué líneas sale. */
export interface Contraria {
  glosa: string;
  /** El módulo dueño de lo que está por asignar. */
  destino: string;
  candidatas: () => Promise<CandidataDeContraria[]>;
  /** La diferencia de una corrección: las líneas de la misma cuenta se suman y, si no queda nada, no hay partida. */
  neta?: boolean;
}

export const CORRECCION = 'bancos.movimiento_corregido';

const laMayor = (fechas: readonly string[]): string => fechas.reduce((mayor, una) => (una > mayor ? una : mayor));

/**
 * Una anulación que llega en dos eventos deja una sola contraria. No así dos reaperturas del mismo anticipo, que
 * comparten origen: cada una deshace su liquidación y solo cuenta la contraria nacida de ella (CT-ORI-r2b).
 */
function yaTieneSuContraria({ id, nombre }: EventoParaRegla, contrarias: readonly Partida[]): boolean {
  if (nombre !== REAPERTURA_DE_ANTICIPO) return contrarias.length > 0;
  return contrarias.some((partida) => partida.instantanea().hechoEventoId === id);
}

/**
 * Asienta la partida que quita de la contabilidad algo que recogió la apertura (CT-ORI-h): reversa las partidas que se
 * le hubieran hecho después y asienta la contraria, con la fecha de la anulación.
 */
export class AsentadorDeContraria {
  private readonly cancelador: CanceladorDePartidas;
  private readonly generador: GeneradorDePartida;
  private readonly apertura: CuentasDeLaApertura;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.cancelador = new CanceladorDePartidas(dependencias);
    this.generador = new GeneradorDePartida(dependencias);
    this.apertura = new CuentasDeLaApertura(dependencias);
  }

  /**
   * @returns false si, neta la diferencia, no quedó nada que asentar.
   * @throws AnulacionDeLoRecogidoPorRevisar si ninguna línea va a una cuenta que la apertura haya traído.
   * @throws FaltaEnlace y los demás errores de una partida: quien llama deshace también las reversas.
   */
  async asentar(operador: Operador, anulando: PorAnular, contraria: Contraria): Promise<boolean> {
    const { cancelacion, evento } = anulando;
    const delMomento = await vigentesDelMomento(this.dependencias, cancelacion.origen, evento.numero);
    const vigentes = delMomento.filter((partida) => !esLaNotaNuevaDe(partida, evento.id));
    const anteriores = await this.sinLasContrarias(vigentes);
    await this.reversar(operador, { anulando, partidas: anteriores });
    const contrarias = vigentes.filter((partida) => !anteriores.includes(partida));
    if (yaTieneSuContraria(evento, contrarias)) return true;
    const deLaContraria = await this.lineas(anulando, contraria);
    const apertura = { empresaId: operador.empresaId, destino: contraria.destino };
    const lineas = await this.apertura.completar(deLaContraria, apertura);
    if (lineas.length === 0) return false;
    const plan = {
      fechaDelHecho: laMayor([anulando.fecha, ...anteriores.map((partida) => partida.fecha)]),
      glosa: contraria.glosa.slice(0, 500),
      origen: cancelacion.origen,
      lineas,
      deLoRecogido: true,
    };
    await this.generador.generar(operador, { eventoId: evento.id, planes: [plan] });
    return true;
  }

  /** La diferencia de una corrección anterior no es la contraria: se reversa como lo demás que se le hizo después. */
  private async sinLasContrarias(vigentes: readonly Partida[]): Promise<Partida[]> {
    const ids = vigentes.flatMap((partida) => partida.instantanea().hechoEventoId ?? []);
    const eventos = await this.dependencias.pendientes.porIds(ids);
    const correcciones = new Set(eventos.filter(({ nombre }) => nombre === CORRECCION).map(({ id }) => id));
    return vigentes.filter((partida) => {
      const { deLoRecogido, hechoEventoId } = partida.instantanea();
      return !deLoRecogido || correcciones.has(hechoEventoId ?? '');
    });
  }

  private async reversar(
    operador: Operador,
    { anulando, partidas }: { anulando: PorAnular; partidas: readonly Partida[] },
  ): Promise<void> {
    const { evento, cancelacion, fecha } = anulando;
    const { ajustes } = cancelacion.cancelacion;
    await this.cancelador.deshacerDeLoRecogido(operador, {
      partidas,
      plan: { ...cancelacion, fechaDelHecho: fecha, cancelacion: { forma: 'reversar', ajustes } },
      causa: { eventoId: evento.id },
    });
  }

  private async lineas(anulando: PorAnular, { candidatas, destino, neta }: Contraria): Promise<LineaPlanificada[]> {
    const inicio = await this.dependencias.inicios.obtener();
    const informado: LoQueSeInformo = { modulos: inicio?.modulosDeLaApertura ?? new Set<string>(), destino };
    const todas = await candidatas();
    // Sin candidatas no hay nada que quitar (lo de Planilla registrado tarde y sin banco).
    if (todas.length === 0) return [];
    const contraria = partidaContraria(todas, informado);
    if (contraria.tipo === 'por_revisar') throw anulando.porRevisar();
    return neta ? netasPorCuenta(contraria.lineas) : contraria.lineas;
  }
}
