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
    if (await this.superada(anulando)) return sinPartida;
    const nueva = this.comoQuedo(anulando);
    if (nueva && nueva.fechaDelHecho >= anulando.contexto.fechaDeInicio)
      return this.sacarDeLaApertura(operador, { anulando, recogido, nueva });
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

  /** Al reprocesar una corrección vieja: algo posterior ya asentó cómo quedó la nota. */
  private async superada({ evento, cancelacion }: PorAnular): Promise<boolean> {
    if (evento.numero === undefined) return false;
    const vigentes = await this.dependencias.origenes.vigentesDe(cancelacion.origen);
    const ids = vigentes.flatMap((partida) => partida.instantanea().hechoEventoId ?? []);
    const eventos = await this.dependencias.pendientes.porIds(ids);
    return eventos.some(({ numero }) => (numero ?? 0) > evento.numero!);
  }

  private async sacarDeLaApertura(
    operador: Operador,
    { anulando, recogido, nueva }: { anulando: PorAnular; recogido: Recogido; nueva: PartidaPlanificada },
  ): Promise<Generado> {
    // Al regenerar el mes de la nota nueva, la contraria de este mismo hecho puede seguir: no se repite.
    if (!(await this.yaTieneSuContraria(anulando))) {
      const situacion = { destino: MODULO, desligado: false };
      await this.asentador.asentar(operador, anulando, {
        glosa: `Anulación de ${recogido.partidas[0]!.glosa}, ya incluida en la apertura y corregida`,
        destino: MODULO,
        candidatas: () => Promise.resolve(candidatasDeLoRegistrado(recogido.partidas, situacion)),
      });
    }
    await this.generador.generar(operador, { eventoId: anulando.evento.id, planes: [nueva] });
    return contabilizado;
  }

  private async yaTieneSuContraria({ evento, cancelacion }: PorAnular): Promise<boolean> {
    const vigentes = await this.dependencias.origenes.vigentesDe(cancelacion.origen);
    return vigentes.some((partida) => {
      const { deLoRecogido, hechoEventoId } = partida.instantanea();
      return deLoRecogido && hechoEventoId === evento.id;
    });
  }
}
