import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { CamadaPorDestetar } from '../../servicios/camadas.api';
import type { HembraPendiente } from '../../servicios/reproduccion.api';
import type { CamadaElegida } from './edicion-de-destete-de-camada';
import type { FilaDePendiente } from './filas-de-pendientes';
import { textoDeDias } from './textos-de-reproduccion';

const rotulo = (hembra: HembraPendiente): string => hembra.arete ?? 'Sin arete';

const fila = (hembra: HembraPendiente, detalle: string): FilaDePendiente => ({
  animalId: hembra.animalId,
  rotulo: rotulo(hembra),
  especie: hembra.especie,
  detalle,
});

export const filasPorRepetirCelo = (hembras: HembraPendiente[]): FilaDePendiente[] =>
  hembras.map((h) => fila(h, `Podía repetir celo desde el ${formatearFecha(h.fechaIndicada)}`));

export const filasDeDestetadasSinServir = (hembras: HembraPendiente[]): FilaDePendiente[] =>
  hembras.map((h) => fila(h, `Destetada y sin servir (${textoDeDias(h.diasDeAtraso)} que toca)`));

export type FilaDeCamada = FilaDePendiente & { camada: CamadaElegida };

export const filasDeCamadas = (camadas: CamadaPorDestetar[]): FilaDeCamada[] =>
  camadas.map((c) => ({
    ...fila(
      c,
      `Nacieron ${c.nacidosVivos} vivos · tocaba destetar el ${formatearFecha(c.fechaIndicada)} (${textoDeDias(c.diasDeAtraso)})`,
    ),
    camada: {
      partoId: c.partoId,
      madre: { id: c.animalId, rotulo: rotulo(c), especie: 'porcino' },
      nacidosVivos: c.nacidosVivos,
      loteId: c.loteId,
    },
  }));
