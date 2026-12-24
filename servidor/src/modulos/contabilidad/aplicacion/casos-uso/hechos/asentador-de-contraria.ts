import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  partidaContraria,
  type CandidataDeContraria,
  type LoQueSeInformo,
} from '../../../dominio/hechos/partida-contraria.js';
import type { LineaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { Partida } from '../../../dominio/partida.js';
import type { Anulando } from './anulacion-de-lo-recogido.js';
import type { AnulacionDeLoRecogidoPorRevisar } from '../../../dominio/hechos/errores-de-hechos.js';
import { CanceladorDePartidas } from './cancelador-de-partidas.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { GeneradorDePartida } from './generador-de-partida.js';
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
}

const laMayor = (fechas: readonly string[]): string => fechas.reduce((mayor, una) => (una > mayor ? una : mayor));

/**
 * Asienta la partida que quita de la contabilidad algo que recogió la apertura (CT-ORI-h): reversa las partidas que se
 * le hubieran hecho después y asienta la contraria, con la fecha de la anulación.
 */
export class AsentadorDeContraria {
  private readonly cancelador: CanceladorDePartidas;
  private readonly generador: GeneradorDePartida;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.cancelador = new CanceladorDePartidas(dependencias);
    this.generador = new GeneradorDePartida(dependencias);
  }

  /**
   * @throws AnulacionDeLoRecogidoPorRevisar si ninguna línea va a una cuenta que la apertura haya traído.
   * @throws FaltaEnlace y los demás errores de una partida: quien llama deshace también las reversas.
   */
  async asentar(operador: Operador, anulando: PorAnular, contraria: Contraria): Promise<void> {
    const { cancelacion, evento } = anulando;
    const vigentes = await vigentesDelMomento(this.dependencias, cancelacion.origen, evento.numero);
    const accesorias = vigentes.filter((partida) => !partida.instantanea().deLoRecogido);
    await this.reversar(operador, { anulando, partidas: accesorias });
    // Una anulación que llega en dos eventos deja una sola contraria.
    if (accesorias.length < vigentes.length) return;
    const fecha = laMayor([anulando.fecha, ...accesorias.map((partida) => partida.fecha)]);
    const plan = {
      fechaDelHecho: fecha,
      glosa: contraria.glosa.slice(0, 500),
      origen: anulando.cancelacion.origen,
      lineas: await this.lineas(anulando, contraria),
      deLoRecogido: true,
    };
    await this.generador.generar(operador, { eventoId: anulando.evento.id, planes: [plan] });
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
      causa: { eventoId: evento.id, nombre: evento.nombre },
    });
  }

  private async lineas(anulando: PorAnular, { candidatas, destino }: Contraria): Promise<LineaPlanificada[]> {
    const inicio = await this.dependencias.inicios.obtener();
    const informado: LoQueSeInformo = { modulos: inicio?.modulosDeLaApertura ?? new Set<string>(), destino };
    const contraria = partidaContraria(await candidatas(), informado);
    if (contraria.tipo === 'por_revisar') throw anulando.porRevisar();
    return contraria.lineas;
  }
}
