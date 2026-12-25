import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CAUSAS_DE_LOTE, type CausaDeFin, type TerminacionDeRelacion } from '../../../dominio/datos-de-relacion.js';
import {
  CausaNoCorrespondeAlContrato,
  CausaNoPermitidaEnElLote,
  ConfirmacionDeInamovilidadRequerida,
  NovedadesDespuesDelFin,
} from '../../../dominio/errores-de-finiquito.js';
import type { RelacionLaboral } from '../../../dominio/relacion-laboral.js';
import { trabajadorExistente, type DependenciasDeTrabajadores } from './dependencias-de-trabajadores.js';
import { InamovilidadDeLaTerminacion, type ProteccionAlTerminar } from './inamovilidad-de-la-terminacion.js';
import { RastroDeIntentosDeTerminacion } from './rastro-de-intentos-de-terminacion.js';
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

/** Si la renuncia o el acuerdo de esa persona consta por escrito (la lista del lote); la casilla general vale para todas. */
const consta = (solicitud: SolicitudDeTerminacionEnLote, trabajadorId: string): boolean =>
  solicitud.constanciasPorEscrito?.includes(trabajadorId) === true;

/** Las casillas confirmadas del lote que le tocan a una persona. */
const casillasDe = (solicitud: SolicitudDeTerminacionEnLote, trabajadorId: string) => ({
  confirmoSinInamovilidad: true,
  confirmoRenunciaEscritaYVoluntaria: solicitud.confirmoRenunciaEscritaYVoluntaria,
  constaPorEscrito: consta(solicitud, trabajadorId),
});

/** Quién se termina y con qué causa, para revisar su protección registrada. */
const personasDe = (
  solicitud: SolicitudDeTerminacionEnLote,
  vigentes: { trabajadorId: string; relacion: RelacionLaboral }[],
) =>
  vigentes.map(({ trabajadorId, relacion }) => ({
    trabajadorId,
    causa: terminacionDe(solicitud, trabajadorId).causaDeFin,
    relacionId: relacion.id.valor,
    consta: consta(solicitud, trabajadorId),
  }));

export class TerminarRelacionesEnLote {
  private readonly individual: TerminarRelacion;
  private readonly inamovilidad: InamovilidadDeLaTerminacion;
  private readonly rastro: RastroDeIntentosDeTerminacion;

  constructor(private readonly dependencias: DependenciasDeTrabajadores) {
    this.individual = new TerminarRelacion(dependencias);
    this.inamovilidad = new InamovilidadDeLaTerminacion(dependencias);
    this.rastro = new RastroDeIntentosDeTerminacion(dependencias);
  }

  /**
   * Termina de una vez la relación vigente de cada persona (hasta 500, en una sola transacción: todo o nada). Cada una pasa
   * por el mismo camino que la terminación individual y deja su auditoría `cerrar` con la confirmación de inamovilidad.
   * Quien ya tenía su relación terminada no se toca.
   * @throws ConfirmacionDeInamovilidadRequerida si no se confirmó.
   * @throws CausaNoPermitidaEnElLote si la causa del lote no es fin de plazo u obra ni despido con responsabilidad.
   * @throws CausaNoCorrespondeAlContrato con la lista de personas a quienes no corresponde fin de plazo u obra: contrato
   *   indefinido o a plazo por fecha con una fecha de fin anterior a la pactada (§26.6). Se les pone otra causa o se quitan.
   * @throws ConstanciaDeRenunciaRequerida si alguna causa es renuncia o mutuo acuerdo y no se confirmó.
   * @throws RatificacionDeRenunciaRequerida si la empresa exige la ratificación y alguna causa es renuncia o mutuo acuerdo:
   *   el lote no lleva ratificaciones, esas personas se terminan una por una.
   * @throws TerminacionConProteccionRegistrada con la lista de personas con protección registrada sin autorización
   *   (genérico, sin la causa). A esas personas se les anota antes la autorización y se les termina una por una. Se decide
   *   **al final**, cuando todo lo demás de todas las personas ya pasó, y cada rechazo queda en la auditoría (H3).
   * @throws NovedadesDespuesDelFin si alguna persona tiene novedades posteriores a la fecha de fin.
   * @throws RecursoNoEncontrado si alguna persona no existe o el usuario no la ve.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeTerminacionEnLote): Promise<ResultadoDeTerminacionEnLote> {
    if (solicitud.confirmoSinInamovilidad !== true) throw new ConfirmacionDeInamovilidadRequerida();
    if (!(CAUSAS_DE_LOTE as readonly string[]).includes(solicitud.causaDeFin ?? 'fin_de_plazo_u_obra')) {
      throw new CausaNoPermitidaEnElLote();
    }
    return this.rastro.conRastro(operador, () =>
      this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
        const ids = [...new Set(solicitud.trabajadorIds)];
        for (const id of ids) await trabajadorExistente(this.dependencias.trabajadores, id);
        // Todas de una vez y en su orden: así dos lotes con las mismas personas no se cruzan.
        await this.dependencias.bloquearPersonas(ids);
        const vigentes = await this.vigentes(ids);
        await this.revisar(solicitud, vigentes);
        const avisos = await this.terminarTodas(operador, solicitud, vigentes);
        const terminadas = vigentes.map(({ trabajadorId }) => trabajadorId);
        return { terminadas, yaTerminadas: ids.filter((id) => !terminadas.includes(id)), avisos };
      }),
    );
  }

  /** Termina a cada una por el camino individual y, **al final**, decide la protección registrada de todas (todo o nada). */
  private async terminarTodas(
    operador: Operador,
    solicitud: SolicitudDeTerminacionEnLote,
    vigentes: { trabajadorId: string; relacion: RelacionLaboral }[],
  ): Promise<ResultadoDeTerminacionEnLote['avisos']> {
    const personas = personasDe(solicitud, vigentes);
    const reglas = await this.inamovilidad.revisarCasillas(operador, {
      personas,
      confirmoRenunciaEscritaYVoluntaria: solicitud.confirmoRenunciaEscritaYVoluntaria,
    });
    const avisos: ResultadoDeTerminacionEnLote['avisos'] = [];
    for (const { trabajadorId } of vigentes) {
      const persona = { operador, trabajadorId };
      const delTrabajador = await this.individual.terminar(
        persona,
        terminacionDe(solicitud, trabajadorId),
        casillasDe(solicitud, trabajadorId),
      );
      avisos.push(...delTrabajador.map((codigo) => ({ trabajadorId, codigo })));
    }
    const decididas = await this.inamovilidad.decidir(operador, { personas, fechaDeFin: solicitud.fechaDeFin, reglas });
    return [...avisos, ...(await this.cerrarProtecciones(solicitud, vigentes, decididas))];
  }

  /** Deja el cierre de la protección de quienes la tenían y devuelve el aviso genérico de quienes lo decidió la regla. */
  private async cerrarProtecciones(
    solicitud: SolicitudDeTerminacionEnLote,
    vigentes: { trabajadorId: string }[],
    protegidas: Map<string, ProteccionAlTerminar>,
  ): Promise<ResultadoDeTerminacionEnLote['avisos']> {
    const avisos: ResultadoDeTerminacionEnLote['avisos'] = [];
    for (const { trabajadorId } of vigentes) {
      const terminacion = terminacionDe(solicitud, trabajadorId);
      const delProtegido = await this.individual.dejarCierreDeProteccion(
        trabajadorId,
        terminacion,
        protegidas.get(trabajadorId),
      );
      avisos.push(...delProtegido.map((codigo) => ({ trabajadorId, codigo })));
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
