import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CausaDeFin, TerminacionDeRelacion } from '../../../dominio/datos-de-relacion.js';
import {
  CausaNoCorrespondeAlContrato,
  ConfirmacionDeInamovilidadRequerida,
  NovedadesDespuesDelFin,
} from '../../../dominio/errores-de-finiquito.js';
import type { RelacionLaboral } from '../../../dominio/relacion-laboral.js';
import { trabajadorExistente, type DependenciasDeTrabajadores } from './dependencias-de-trabajadores.js';
import { InamovilidadDeLaTerminacion } from './inamovilidad-de-la-terminacion.js';
import { causaNoCorrespondeAlContrato, TerminarRelacion } from './terminar-relacion.js';

/** Las relaciones que se terminan juntas: normalmente un grupo de cortadores al acabar la temporada. */
export interface SolicitudDeTerminacionEnLote {
  trabajadorIds: string[];
  fechaDeFin: string;
  /** Por omisión `fin_de_plazo_u_obra`: la causa de quien termina su temporada. */
  causaDeFin?: CausaDeFin;
  /** Otra causa para algunas personas (por su `trabajadorId`): las demás usan `causaDeFin`. */
  causasPorTrabajador?: Record<string, CausaDeFin>;
  /** Debe ser `true`: nadie del lote está embarazada, en lactancia ni con inamovilidad (P-44). */
  confirmoSinInamovilidad?: boolean;
  /** La renuncia o el acuerdo constan por escrito y son voluntarios: una sola casilla del lote, si alguna causa la pide. */
  confirmoRenunciaEscritaYVoluntaria?: boolean;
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

/** Quién se termina y con qué causa, para revisar su protección registrada. */
const personasDe = (solicitud: SolicitudDeTerminacionEnLote, vigentes: { trabajadorId: string }[]) =>
  vigentes.map(({ trabajadorId }) => ({ trabajadorId, causa: terminacionDe(solicitud, trabajadorId).causaDeFin }));

export class TerminarRelacionesEnLote {
  private readonly individual: TerminarRelacion;
  private readonly inamovilidad: InamovilidadDeLaTerminacion;

  constructor(private readonly dependencias: DependenciasDeTrabajadores) {
    this.individual = new TerminarRelacion(dependencias);
    this.inamovilidad = new InamovilidadDeLaTerminacion(dependencias);
  }

  /**
   * Termina de una vez la relación vigente de cada persona (hasta 500, en una sola transacción: todo o nada). Cada una pasa
   * por el mismo camino que la terminación individual y deja su auditoría `cerrar` con la confirmación de inamovilidad.
   * Quien ya tenía su relación terminada no se toca.
   * @throws ConfirmacionDeInamovilidadRequerida si no se confirmó.
   * @throws CausaNoCorrespondeAlContrato con la lista de personas a quienes no corresponde fin de plazo u obra: contrato
   *   indefinido o a plazo por fecha con una fecha de fin anterior a la pactada (§26.6). Se les pone otra causa o se quitan.
   * @throws ConstanciaDeRenunciaRequerida si alguna causa es renuncia o mutuo acuerdo y no se confirmó.
   * @throws TerminacionConProteccionRegistrada con la lista de personas con protección registrada sin autorización
   *   (genérico, sin la causa). A esas personas se les anota antes la autorización y se les termina una por una.
   * @throws NovedadesDespuesDelFin si alguna persona tiene novedades posteriores a la fecha de fin.
   * @throws RecursoNoEncontrado si alguna persona no existe o el usuario no la ve.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeTerminacionEnLote): Promise<ResultadoDeTerminacionEnLote> {
    if (solicitud.confirmoSinInamovilidad !== true) throw new ConfirmacionDeInamovilidadRequerida();
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const ids = [...new Set(solicitud.trabajadorIds)];
      for (const id of ids) await trabajadorExistente(this.dependencias.trabajadores, id);
      const vigentes = await this.vigentes(ids);
      await this.revisar(solicitud, vigentes);
      const avisos = await this.terminarTodas(operador, solicitud, vigentes);
      const terminadas = vigentes.map(({ trabajadorId }) => trabajadorId);
      return { terminadas, yaTerminadas: ids.filter((id) => !terminadas.includes(id)), avisos };
    });
  }

  /** Revisa la protección registrada de todas (todo o nada) y termina a cada una por el camino individual. */
  private async terminarTodas(
    operador: Operador,
    solicitud: SolicitudDeTerminacionEnLote,
    vigentes: { trabajadorId: string }[],
  ): Promise<ResultadoDeTerminacionEnLote['avisos']> {
    const protegidas = await this.inamovilidad.revisar(operador, {
      personas: personasDe(solicitud, vigentes),
      fechaDeFin: solicitud.fechaDeFin,
      confirmoRenunciaEscritaYVoluntaria: solicitud.confirmoRenunciaEscritaYVoluntaria,
    });
    const avisos: ResultadoDeTerminacionEnLote['avisos'] = [];
    for (const { trabajadorId } of vigentes) {
      const terminacion = terminacionDe(solicitud, trabajadorId);
      const delTrabajador = await this.individual.terminar(trabajadorId, terminacion, {
        confirmoSinInamovilidad: true,
        confirmoRenunciaEscritaYVoluntaria: solicitud.confirmoRenunciaEscritaYVoluntaria,
        proteccion: protegidas.get(trabajadorId),
      });
      avisos.push(...delTrabajador.map((codigo) => ({ trabajadorId, codigo })));
    }
    return avisos;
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
    const ids = vigentes.map(({ trabajadorId }) => trabajadorId);
    const conNovedades = await this.dependencias.uso.trabajadoresConNovedadesDespuesDe(ids, solicitud.fechaDeFin);
    if (conNovedades.length > 0) throw new NovedadesDespuesDelFin(conNovedades);
  }
}
