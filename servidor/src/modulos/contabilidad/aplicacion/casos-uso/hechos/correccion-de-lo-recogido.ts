import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  candidatasDeLaCorreccion,
  candidatasDeLoRegistrado,
} from '../../../dominio/hechos/recogida-de-lo-registrado.js';
import type { PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import { AsentadorDeContraria, type Contraria, type PorAnular } from './asentador-de-contraria.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import type { Generado } from './generador-de-hecho.js';
import { GeneradorDePartida } from './generador-de-partida.js';
import { reemplazadaDespues } from './lo-posterior-de-la-nota.js';
import type { Recogido } from './lo-recogido-por-la-apertura.js';

const MODULO = 'bancos';
const contabilizado: Generado = { estado: 'contabilizado', reprocesar: [] };
const sinPartida: Generado = { estado: 'sin_partida', reprocesar: [] };

/**
 * Corregir una nota bancaria que la apertura ya traía (CT-ORI-h). Siempre se mide contra lo que ella trae: si la nota
 * sigue antes del inicio, una sola partida por la diferencia; si pasa al inicio o después, la contraria con la fecha de
 * la corrección y la nota nueva con la suya, que desde entonces es una partida como cualquier otra.
 */
export class CorreccionDeLoRecogido {
  private readonly asentador: AsentadorDeContraria;
  private readonly generador: GeneradorDePartida;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.asentador = new AsentadorDeContraria(dependencias);
    this.generador = new GeneradorDePartida(dependencias);
  }

  /** @throws los mismos que `AsentadorDeContraria.asentar`. */
  async procesar(operador: Operador, anulando: PorAnular, recogido: Recogido): Promise<Generado> {
    const nueva = this.comoQuedo(anulando);
    if (nueva && nueva.fechaDelHecho >= anulando.contexto.fechaDeInicio)
      return this.sacarDeLaApertura(operador, { anulando, recogido, nueva });
    if (await this.reemplazada(anulando)) return sinPartida;
    const recogidas = recogido.partidas;
    const contraria: Contraria = {
      glosa: `Corrección de una nota que la apertura ya incluía: ${recogidas[0]!.glosa}`,
      destino: MODULO,
      neta: true,
      candidatas: () => {
        const situacion = { destino: MODULO, desligado: false };
        return Promise.resolve(
          nueva
            ? candidatasDeLaCorreccion({ recogidas, nueva }, situacion)
            : candidatasDeLoRegistrado(recogidas, situacion),
        );
      },
    };
    return (await this.asentador.asentar(operador, anulando, contraria)) ? contabilizado : sinPartida;
  }

  /** La partida de la nota como quedó, con su fecha real. */
  private comoQuedo({ evento, contexto }: PorAnular): PartidaPlanificada | null {
    const plan = this.dependencias.catalogo.de(evento.nombre)!.planear(evento, contexto);
    return plan.tipo === 'correccion' ? plan.partida : null;
  }

  private reemplazada({ evento, cancelacion }: PorAnular): Promise<boolean> {
    return reemplazadaDespues(this.dependencias, evento, cancelacion.origen);
  }

  /** La contraria va siempre que falte: lo posterior cambia la nota nueva, no lo que la apertura trajo. */
  private async sacarDeLaApertura(
    operador: Operador,
    { anulando, recogido, nueva }: { anulando: PorAnular; recogido: Recogido; nueva: PartidaPlanificada },
  ): Promise<Generado> {
    // Al regenerar el mes de la nota nueva, la contraria de este mismo hecho puede seguir: no se repite.
    const { contraria, nueva: asentada } = await this.loQueYaTiene(anulando);
    if (!contraria) {
      const situacion = { destino: MODULO, desligado: false };
      await this.asentador.asentar(operador, anulando, {
        glosa: `Anulación de ${recogido.partidas[0]!.glosa}, ya incluida en la apertura y corregida`,
        destino: MODULO,
        candidatas: () => Promise.resolve(candidatasDeLoRegistrado(recogido.partidas, situacion)),
      });
    }
    if (asentada || (await this.reemplazada(anulando))) return contabilizado;
    await this.generador.generar(operador, { eventoId: anulando.evento.id, planes: [nueva] });
    return { ...contabilizado, asentoLaNotaNueva: true };
  }

  /** Las partidas de este mismo hecho que siguen vigentes. */
  private async loQueYaTiene({ evento, cancelacion }: PorAnular): Promise<{ contraria: boolean; nueva: boolean }> {
    const vigentes = await this.dependencias.origenes.vigentesDe(cancelacion.origen);
    const propias = vigentes.map((partida) => partida.instantanea()).filter((p) => p.hechoEventoId === evento.id);
    return { contraria: propias.some((p) => p.deLoRecogido), nueva: propias.some((p) => !p.deLoRecogido) };
  }
}
