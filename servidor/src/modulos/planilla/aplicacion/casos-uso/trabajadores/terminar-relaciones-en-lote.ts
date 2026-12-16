import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  CAUSAS_DE_LOTE,
  exigeConstanciaEscrita,
  type CausaDeFin,
  type TerminacionDeRelacion,
} from '../../../dominio/datos-de-relacion.js';
import {
  CausaNoCorrespondeAlContrato,
  CausaNoPermitidaEnElLote,
  ConfirmacionDeInamovilidadRequerida,
  ConstanciaEscritaRequerida,
  NovedadesDespuesDelFin,
} from '../../../dominio/errores-de-finiquito.js';
import type { RelacionLaboral } from '../../../dominio/relacion-laboral.js';
import { trabajadorExistente, type DependenciasDeTrabajadores } from './dependencias-de-trabajadores.js';
import { causaNoCorrespondeAlContrato, TerminarRelacion } from './terminar-relacion.js';

/** Las relaciones que se terminan juntas: normalmente un grupo de cortadores al acabar la temporada. */
export interface SolicitudDeTerminacionEnLote {
  trabajadorIds: string[];
  fechaDeFin: string;
  /** Por omisión `fin_de_plazo_u_obra`; solo vale esa o `despido_injustificado` (`CAUSAS_DE_LOTE`). */
  causaDeFin?: CausaDeFin;
  /** Otra causa para algunas personas (por su `trabajadorId`), la que sea: las demás usan `causaDeFin`. */
  causasPorTrabajador?: Record<string, CausaDeFin>;
  /** Quiénes tienen renuncia o mutuo acuerdo que consta por escrito y firmado por el trabajador (CT arts. 30 y 83). */
  constanciasPorEscrito?: string[];
  /** Debe ser `true`: nadie del lote está embarazada, en lactancia ni con inamovilidad (P-44). */
  confirmoSinInamovilidad?: boolean;
}

/** Quiénes se terminaron y a quiénes no hubo que tocar por tener ya terminada su relación (el lote es idempotente). */
export interface ResultadoDeTerminacionEnLote {
  terminadas: string[];
  yaTerminadas: string[];
  /** Los avisos por persona (p. ej. `terminacion_con_posible_inamovilidad` de quien tiene `es_madre`). */
  avisos: { trabajadorId: string; codigo: string }[];
}

export const MAXIMO_DE_RELACIONES_POR_LOTE = 500;

/** La terminación de una persona: su causa propia o la del lote (por omisión, fin de plazo u obra). */
const terminacionDe = (solicitud: SolicitudDeTerminacionEnLote, trabajadorId: string): TerminacionDeRelacion => ({
  fechaDeFin: solicitud.fechaDeFin,
  causaDeFin: solicitud.causasPorTrabajador?.[trabajadorId] ?? solicitud.causaDeFin ?? 'fin_de_plazo_u_obra',
});

export class TerminarRelacionesEnLote {
  private readonly individual: TerminarRelacion;

  constructor(private readonly dependencias: DependenciasDeTrabajadores) {
    this.individual = new TerminarRelacion(dependencias);
  }

  /**
   * Termina de una vez la relación vigente de cada persona (hasta 500, en una sola transacción: todo o nada). Cada una pasa
   * por el mismo camino que la terminación individual y deja su auditoría `cerrar` con la confirmación de inamovilidad.
   * Quien ya tenía su relación terminada no se toca.
   * @throws ConfirmacionDeInamovilidadRequerida si no se confirmó.
   * @throws CausaNoPermitidaEnElLote si la causa del lote no es fin de plazo u obra ni despido con responsabilidad.
   * @throws ConstanciaEscritaRequerida con las personas de renuncia o mutuo acuerdo sin la confirmación del escrito firmado.
   * @throws CausaNoCorrespondeAlContrato con la lista de personas a quienes no corresponde fin de plazo u obra: contrato
   *   indefinido o a plazo por fecha con una fecha de fin anterior a la pactada (§26.6). Se les pone otra causa o se quitan.
   * @throws NovedadesDespuesDelFin si alguna persona tiene novedades posteriores a la fecha de fin.
   * @throws RecursoNoEncontrado si alguna persona no existe o el usuario no la ve.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeTerminacionEnLote): Promise<ResultadoDeTerminacionEnLote> {
    if (solicitud.confirmoSinInamovilidad !== true) throw new ConfirmacionDeInamovilidadRequerida();
    if (!(CAUSAS_DE_LOTE as readonly string[]).includes(solicitud.causaDeFin ?? 'fin_de_plazo_u_obra')) {
      throw new CausaNoPermitidaEnElLote();
    }
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const ids = [...new Set(solicitud.trabajadorIds)];
      for (const id of ids) await trabajadorExistente(this.dependencias.trabajadores, id);
      const vigentes = await this.vigentes(ids);
      await this.revisar(solicitud, vigentes);
      const avisos: ResultadoDeTerminacionEnLote['avisos'] = [];
      for (const { trabajadorId } of vigentes) {
        const terminacion = terminacionDe(solicitud, trabajadorId);
        const consta = solicitud.constanciasPorEscrito?.includes(trabajadorId) === true;
        const delTrabajador = await this.individual.terminar(trabajadorId, terminacion, consta);
        avisos.push(...delTrabajador.map((codigo) => ({ trabajadorId, codigo })));
      }
      const terminadas = vigentes.map(({ trabajadorId }) => trabajadorId);
      return { terminadas, yaTerminadas: ids.filter((id) => !terminadas.includes(id)), avisos };
    });
  }

  private async vigentes(ids: string[]): Promise<{ trabajadorId: string; relacion: RelacionLaboral }[]> {
    const vigentes: { trabajadorId: string; relacion: RelacionLaboral }[] = [];
    for (const trabajadorId of ids) {
      const relacion = await this.dependencias.relaciones.vigenteDe(trabajadorId);
      if (relacion) vigentes.push({ trabajadorId, relacion });
    }
    return vigentes;
  }

  /** Lo que impide el lote: causas que no corresponden al contrato (se listan las personas) y novedades posteriores al fin. */
  private async revisar(
    solicitud: SolicitudDeTerminacionEnLote,
    vigentes: { trabajadorId: string; relacion: RelacionLaboral }[],
  ): Promise<void> {
    const noCalzan = vigentes
      .filter(({ trabajadorId, relacion }) =>
        causaNoCorrespondeAlContrato(relacion, terminacionDe(solicitud, trabajadorId)),
      )
      .map(({ trabajadorId }) => trabajadorId);
    if (noCalzan.length > 0) throw new CausaNoCorrespondeAlContrato(noCalzan);
    const sinEscrito = vigentes
      .filter(({ trabajadorId }) => exigeConstanciaEscrita(terminacionDe(solicitud, trabajadorId).causaDeFin))
      .filter(({ trabajadorId }) => solicitud.constanciasPorEscrito?.includes(trabajadorId) !== true)
      .map(({ trabajadorId }) => trabajadorId);
    if (sinEscrito.length > 0) throw new ConstanciaEscritaRequerida(sinEscrito);
    const ids = vigentes.map(({ trabajadorId }) => trabajadorId);
    const conNovedades = await this.dependencias.uso.trabajadoresConNovedadesDespuesDe(ids, solicitud.fechaDeFin);
    if (conNovedades.length > 0) throw new NovedadesDespuesDelFin(conNovedades);
  }
}
