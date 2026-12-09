import { ParcelaConAnimales, ParcelaConHistoriaGanadera } from '../../../dominio/potrero.js';
import type { DependenciasDePotreros } from './dependencias-de-potreros.js';

/** Escucha los avisos de Parcelas: una parcela con animales no se inactiva y una con historia ganadera no se elimina. */
export class RechazarParcelaConAnimales {
  constructor(private readonly dependencias: Pick<DependenciasDePotreros, 'consultas'>) {}

  /** @throws ParcelaConAnimales si hay animales en la parcela en `fecha` o después. */
  async alInactivar({ parcelaId, fecha }: { parcelaId: string; fecha: string }): Promise<void> {
    if (await this.dependencias.consultas.hayAnimalesDesde(parcelaId, fecha))
      throw new ParcelaConAnimales('El potrero tiene animales: muévalos antes de inactivarlo.');
  }

  /** @throws ParcelaConHistoriaGanadera si algún animal estuvo alguna vez en la parcela. */
  async alEliminar({ parcelaId }: { parcelaId: string }): Promise<void> {
    if (await this.dependencias.consultas.tuvoAnimales(parcelaId))
      throw new ParcelaConHistoriaGanadera('El potrero tiene historia ganadera: inactívelo en lugar de eliminarlo.');
  }
}
