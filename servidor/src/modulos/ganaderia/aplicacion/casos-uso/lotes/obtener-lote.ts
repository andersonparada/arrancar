import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { anotadasSinCausa, baseDelTope, topeDelDia } from '../../../dominio/tope-de-mortalidad.js';
import type { FichaDeLoteDto } from '../../dto/lote.dto.js';
import { vigentes } from '../movimientos-de-lote/libro-del-lote.js';
import type { DependenciasDeLotes } from './dependencias-de-lotes.js';

type Dependencias = Pick<
  DependenciasDeLotes,
  'unidadDeTrabajo' | 'consultas' | 'movimientos' | 'configuracion' | 'reloj'
>;

export class ObtenerLote {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * El lote con los animales que tiene hoy; por cabezas, además, cuántas muertes aún se anotan hoy sin causa.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   */
  ejecutar(operador: Operador, loteId: string): Promise<FichaDeLoteDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ficha = await consultas.ficha(loteId);
      if (ficha.manejo !== 'por_cabezas' || ficha.estado !== 'abierto') return ficha;
      return { ...ficha, muertesSinCausa: await this.sinCausa(operador, ficha) };
    });
  }

  /** `nunca`: la empresa no deja anotar ninguna sin causa en esa especie, sea cual sea el día. */
  private async sinCausa(operador: Operador, { id, especie }: FichaDeLoteDto) {
    const { movimientos, configuracion, reloj } = this.dependencias;
    const tope = await configuracion.topeDeMortalidad(operador, especie);
    const libro = vigentes(await movimientos.delLote(id));
    const hoy = await reloj.hoy(operador);
    const maximo = topeDelDia(baseDelTope(libro, hoy), tope);
    return {
      quedanHoy: Math.max(0, maximo - anotadasSinCausa(libro, hoy)),
      nunca: tope.porcentaje === 0 && tope.cabezas === 0,
    };
  }
}
