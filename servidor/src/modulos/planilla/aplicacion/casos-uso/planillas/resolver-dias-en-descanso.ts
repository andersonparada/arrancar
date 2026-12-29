import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DiaComunNoPendiente } from '../../../dominio/dias-comunes-en-descanso.js';
import type { Planilla } from '../../../dominio/planilla.js';
import type { DiaComunEnDescanso } from '../../dias-comunes-en-descanso.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { ArreglosDeDiaComun, ContextoDelArreglo } from './arreglos-de-dia-comun.js';
import { cadaUna, type ResultadoDelArreglo } from './cada-una.js';
import { exigirAlcanceCompleto, exigirMontos, type DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { planillaParaModificar } from './dependencias-de-planillas.js';
import { devolverABorrador } from './devolver-a-borrador.js';
import { planillaConDias } from './vista-de-dias-comunes.js';
import type { VolverADiaComun } from './volver-a-dia-comun.js';

export interface PersonaPorResolver {
  trabajadorId: string;
  /** Las horas con recargo; nulas, las de su jornada según la parte anotada. */
  horas: string | null;
}

export type SolicitudDeArreglo = { fecha: string; motivo: string; personas: PersonaPorResolver[] } & (
  | { accion: 'pagar_con_recargo' }
  | { accion: 'no_trabajo' }
  | { accion: 'descanso_otro_dia'; otroDia: string }
  | { accion: 'volver_dia_comun' }
);

export interface PeticionDeArreglo {
  planillaId: string;
  solicitud: SolicitudDeArreglo;
  vista: VistaDeMontos;
}

export class ResolverDiasEnDescanso {
  constructor(
    private readonly dependencias: DependenciasDeCalculo,
    private readonly arreglos: ArreglosDeDiaComun,
    private readonly volverADiaComun: VolverADiaComun,
  ) {}

  /**
   * Resuelve de una vez el día común de varias personas en una fecha: la planilla calculada vuelve a borrador y hay que
   * calcularla de nuevo. La persona que no se puede resolver no traba a las demás: queda como estaba y se dice por qué.
   * @throws PlanillaNoCalculada, PlanillaFueraDeAlcance o DiaComunNoPendiente; si no se resolvió ninguna, por qué.
   */
  ejecutar(operador: Operador, datos: PeticionDeArreglo): Promise<ResultadoDelArreglo> {
    const { planillaId, solicitud, vista } = datos;
    exigirMontos(vista);
    const { unidadDeTrabajo, planillas, aprobacion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = await planillaParaModificar(planillas, planillaId);
      planilla.exigirCalculada();
      await exigirAlcanceCompleto(aprobacion, planillaId);
      const contexto: ContextoDelArreglo = { operador, planillaId, motivo: solicitud.motivo };
      if (solicitud.accion === 'volver_dia_comun') return this.quitarRecargos(planilla, solicitud, contexto);
      // Antes de soltar los recibos: de sus líneas sale lo producido.
      const dias = await this.pendientesDe(planilla, solicitud);
      await devolverABorrador(this.dependencias, planilla, solicitud.motivo);
      return cadaUna(unidadDeTrabajo, dias, (persona, dia) => this.arreglar(dia, { persona, solicitud, contexto }));
    });
  }

  private async quitarRecargos(planilla: Planilla, solicitud: SolicitudDeArreglo, contexto: ContextoDelArreglo) {
    const conDias = planillaConDias(planilla.instantanea());
    const recargos = elegidos(conDias ? await this.dependencias.recargos.de(conDias) : [], solicitud);
    await devolverABorrador(this.dependencias, planilla, solicitud.motivo);
    return cadaUna(this.dependencias.unidadDeTrabajo, recargos, (_, recargo) =>
      this.volverADiaComun.ejecutar(recargo, contexto),
    );
  }

  private async pendientesDe(planilla: Planilla, solicitud: SolicitudDeArreglo) {
    const conDias = planillaConDias(planilla.instantanea());
    return elegidos(conDias ? await this.dependencias.diasComunes.de(conDias) : [], solicitud);
  }

  private arreglar(
    dia: DiaComunEnDescanso,
    datos: { persona: PersonaPorResolver; solicitud: SolicitudDeArreglo; contexto: ContextoDelArreglo },
  ): Promise<void> {
    const { persona, solicitud, contexto } = datos;
    if (solicitud.accion === 'pagar_con_recargo') return this.arreglos.pagarConRecargo(dia, persona.horas, contexto);
    if (solicitud.accion === 'descanso_otro_dia')
      return this.arreglos.descansoOtroDia(dia, solicitud.otroDia, contexto);
    return this.arreglos.noTrabajo(dia, contexto);
  }
}

/** Lo pendiente de cada persona elegida en la fecha. @throws DiaComunNoPendiente */
function elegidos<T extends { fecha: string; trabajadorId: string }>(
  pendientes: readonly T[],
  { fecha, personas }: SolicitudDeArreglo,
): [PersonaPorResolver, T][] {
  return personas.map((persona) => {
    const dia = pendientes.find((d) => d.fecha === fecha && d.trabajadorId === persona.trabajadorId);
    if (!dia) throw new DiaComunNoPendiente();
    return [persona, dia];
  });
}
