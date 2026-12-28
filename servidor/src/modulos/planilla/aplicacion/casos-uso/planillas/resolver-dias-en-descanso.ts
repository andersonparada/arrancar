import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DiaComunNoPendiente } from '../../../dominio/dias-comunes-en-descanso.js';
import type { Planilla } from '../../../dominio/planilla.js';
import type { DiaComunEnDescanso } from '../../dias-comunes-en-descanso.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { ArreglosDeDiaComun, ContextoDelArreglo } from './arreglos-de-dia-comun.js';
import { exigirAlcanceCompleto, exigirMontos, type DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { planillaParaModificar } from './dependencias-de-planillas.js';
import { devolverABorrador } from './devolver-a-borrador.js';
import { planillaConDias } from './vista-de-dias-comunes.js';

export interface PersonaPorResolver {
  trabajadorId: string;
  /** Las horas con recargo; nulas, las de su jornada según la parte anotada. */
  horas: string | null;
}

export type SolicitudDeArreglo = { fecha: string; motivo: string; personas: PersonaPorResolver[] } & (
  { accion: 'pagar_con_recargo' } | { accion: 'no_trabajo' } | { accion: 'descanso_otro_dia'; otroDia: string }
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
  ) {}

  /**
   * Resuelve de una vez el día común de varias personas en una fecha, todo o nada: la planilla calculada vuelve a
   * borrador y hay que calcularla de nuevo.
   * @throws PlanillaNoCalculada, PlanillaFueraDeAlcance, DiaComunNoPendiente o DiaComunNoSeResuelveAsi.
   */
  ejecutar(operador: Operador, datos: PeticionDeArreglo): Promise<{ resueltas: number }> {
    const { planillaId, solicitud, vista } = datos;
    exigirMontos(vista);
    const { unidadDeTrabajo, planillas, aprobacion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = await planillaParaModificar(planillas, planillaId);
      planilla.exigirCalculada();
      await exigirAlcanceCompleto(aprobacion, planillaId);
      // Antes de soltar los recibos: de sus líneas sale lo producido.
      const dias = await this.pendientesDe(planilla, solicitud);
      await devolverABorrador(this.dependencias, planilla, solicitud.motivo);
      const contexto: ContextoDelArreglo = { operador, planillaId, motivo: solicitud.motivo };
      for (const [persona, dia] of dias) await this.arreglar(dia, { persona, solicitud, contexto });
      return { resueltas: dias.length };
    });
  }

  private async pendientesDe(
    planilla: Planilla,
    { fecha, personas }: SolicitudDeArreglo,
  ): Promise<[PersonaPorResolver, DiaComunEnDescanso][]> {
    const conDias = planillaConDias(planilla.instantanea());
    const todos = conDias ? await this.dependencias.diasComunes.de(conDias) : [];
    return personas.map((persona) => {
      const dia = todos.find((d) => d.fecha === fecha && d.trabajadorId === persona.trabajadorId);
      if (!dia) throw new DiaComunNoPendiente();
      return [persona, dia];
    });
  }

  private arreglar(
    dia: DiaComunEnDescanso,
    datos: { persona: PersonaPorResolver; solicitud: SolicitudDeArreglo; contexto: ContextoDelArreglo },
  ): Promise<void> {
    const { persona, solicitud, contexto } = datos;
    if (solicitud.accion === 'pagar_con_recargo') return this.arreglos.pagarConRecargo(dia, persona.horas, contexto);
    if (solicitud.accion === 'no_trabajo') return this.arreglos.noTrabajo(dia, contexto);
    return this.arreglos.descansoOtroDia(dia, solicitud.otroDia, contexto);
  }
}
