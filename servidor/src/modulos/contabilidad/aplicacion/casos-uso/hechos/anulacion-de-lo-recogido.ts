import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  claseDeLaAnulacion,
  diaDeLaAnulacion,
  loCuidaSuModulo,
} from '../../../dominio/hechos/anulaciones-de-lo-recogido.js';
import { AnulacionDeLoRecogidoPorRevisar } from '../../../dominio/hechos/errores-de-hechos.js';
import { despuesDeArmar } from '../../../dominio/hechos/momento-de-la-apertura.js';
import { laAperturaLoTrae } from '../../../dominio/hechos/partida-contraria.js';
import type {
  CancelacionPlanificada,
  ContextoDeReglas,
  EventoParaRegla,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { ContrariaDeLaCompra } from './contraria-de-la-compra.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import type { Generado } from './generador-de-hecho.js';
import { LoRecogidoPorLaApertura, type Recogido } from './lo-recogido-por-la-apertura.js';

export const SE_CONTABILIZA_AL_ARMAR = 'Se contabilizará al armar la apertura.';

/** La anulación o corrección que se está procesando. */
export interface Anulando {
  evento: EventoParaRegla;
  contexto: ContextoDeReglas;
  cancelacion: CancelacionPlanificada;
  /** Con él es una corrección: el origen que corrige. */
  origenCorregido: CancelacionPlanificada['origen'] | null;
}

/**
 * Anular o corregir lo que recogió la apertura (CT-ORI-h): sin la apertura armada espera; si la apertura todavía lo
 * trae y no hay regla que sepa quitarlo, queda visible para el contador.
 */
export class AnulacionDeLoRecogido {
  private readonly recogido: LoRecogidoPorLaApertura;

  private readonly compra: ContrariaDeLaCompra;

  constructor(dependencias: DependenciasDeHechos) {
    this.recogido = new LoRecogidoPorLaApertura(dependencias);
    this.compra = new ContrariaDeLaCompra(dependencias);
  }

  /**
   * @returns cómo quedó el hecho, o `null` si no hay nada recogido que corregir (sigue el camino de siempre).
   * @throws AnulacionDeLoRecogidoPorRevisar si la apertura lo trae y nadie sabe armar la partida que lo quita.
   */
  async procesar(operador: Operador, anulando: Anulando): Promise<Generado | null> {
    const { evento, contexto, cancelacion } = anulando;
    if (loCuidaSuModulo(evento.nombre)) return null;
    const recogido = await this.recogido.de(cancelacion.origen, anulando);
    if (!recogido) return null;
    if (!contexto.aperturaArmadaEn) return sinLaApertura(evento);
    if (!laTraeTodavia(anulando)) return null;
    if (!esCompraAnulada(evento, recogido)) throw porRevisar(anulando, recogido);
    const dia = diaDeLaAnulacion(evento, cancelacion.fechaDelHecho);
    const fecha = dia > contexto.fechaDeInicio ? dia : contexto.fechaDeInicio;
    const datos = { ...anulando, recogido, fecha, porRevisar: () => porRevisar(anulando, recogido) };
    await this.compra.asentar(operador, datos);
    return { estado: 'contabilizado', reprocesar: [] };
  }
}

/** La única que hoy tiene regla: anular una compra o nota del libro (lo demás llega en los pasos siguientes). */
const esCompraAnulada = (evento: EventoParaRegla, recogido: Recogido): boolean =>
  evento.nombre === 'libro-de-compras.documento_anulado' &&
  recogido.evento.nombre === 'libro-de-compras.documento_registrado';

/** Lo eliminado ya no estará en la apertura que se arme: no hay nada que esperar. */
const sinLaApertura = ({ nombre }: EventoParaRegla): Generado | null =>
  nombre.endsWith('_eliminado') ? null : { estado: 'pendiente', motivo: SE_CONTABILIZA_AL_ARMAR, reprocesar: [] };

/** Una corrección hecha antes de armar ya está en la apertura, sea cual sea su fecha. */
function laTraeTodavia({ evento, contexto, cancelacion, origenCorregido }: Anulando): boolean {
  const posterior = despuesDeArmar(evento, contexto);
  if (origenCorregido) return posterior;
  const desdeElInicio = diaDeLaAnulacion(evento, cancelacion.fechaDelHecho) >= contexto.fechaDeInicio;
  return laAperturaLoTrae(claseDeLaAnulacion(evento), { desdeElInicio, despuesDeArmar: posterior });
}

/** Sin el monto si es de lectura reservada o de Planilla, que no lo muestra sin su permiso. */
function porRevisar({ evento, origenCorregido }: Anulando, { partidas }: Recogido): AnulacionDeLoRecogidoPorRevisar {
  const lineas = partidas.flatMap((partida) => partida.lineas);
  const reservado = evento.nombre.startsWith('planilla.') || lineas.some(({ reserva }) => reserva);
  const total = lineas.reduce((suma, { debe }) => suma + debe, 0);
  return new AnulacionDeLoRecogidoPorRevisar({
    corregido: !!origenCorregido,
    que: partidas[0]!.glosa,
    fecha: partidas[0]!.fechaDelHecho,
    monto: reservado || total === 0 ? null : deCentavos(total),
  });
}
