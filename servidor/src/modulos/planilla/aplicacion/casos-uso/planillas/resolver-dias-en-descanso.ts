import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DiaComunNoPendiente } from '../../../dominio/dias-comunes-en-descanso.js';
import type { Planilla } from '../../../dominio/planilla.js';
import type { DiaComunEnDescanso } from '../../dias-comunes-en-descanso.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { PendienteDeDestajo } from '../../pendientes-de-destajo.js';
import type { ArreglosDeDestajo } from './arreglos-de-destajo.js';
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
  /** Lo producido (`anotar_lo_producido`) o las unidades de la tarde (`repartir_la_tarde`). */
  cantidad?: string;
  /** La tarifa pactada de otra labor, y si es por hora o por día. */
  tarifa?: string;
  por?: 'hora' | 'dia';
}

export type SolicitudDeArreglo = { fecha: string; motivo: string; personas: PersonaPorResolver[] } & (
  | { accion: 'pagar_con_recargo' }
  | { accion: 'no_trabajo' }
  | { accion: 'descanso_otro_dia'; otroDia: string }
  | { accion: 'volver_dia_comun' }
  | { accion: 'anotar_lo_producido'; conceptoId: string }
  | { accion: 'otra_labor' }
  /** `estimado`: las cantidades salieron del reparto propuesto por horas. */
  | { accion: 'repartir_la_tarde'; estimado?: boolean }
);

type SolicitudDeDestajo = Extract<
  SolicitudDeArreglo,
  { accion: 'anotar_lo_producido' | 'otra_labor' | 'repartir_la_tarde' }
>;

const esDeDestajo = (solicitud: SolicitudDeArreglo): solicitud is SolicitudDeDestajo =>
  ['anotar_lo_producido', 'otra_labor', 'repartir_la_tarde'].includes(solicitud.accion);

export interface PeticionDeArreglo {
  planillaId: string;
  solicitud: SolicitudDeArreglo;
  vista: VistaDeMontos;
}

/** Con qué se resuelve cada cosa. */
export interface SalidasDeLoAnotado {
  arreglos: ArreglosDeDiaComun;
  volverADiaComun: VolverADiaComun;
  destajo: ArreglosDeDestajo;
}

export class ResolverDiasEnDescanso {
  constructor(
    private readonly dependencias: DependenciasDeCalculo,
    private readonly salidas: SalidasDeLoAnotado,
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
      if (esDeDestajo(solicitud)) return this.resolverDestajo(planilla, solicitud, contexto);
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
      this.salidas.volverADiaComun.ejecutar(recargo, contexto),
    );
  }

  private async resolverDestajo(planilla: Planilla, solicitud: SolicitudDeDestajo, contexto: ContextoDelArreglo) {
    const conDias = planillaConDias(planilla.instantanea());
    const pendiente = conDias ? await this.dependencias.destajo.de(conDias) : null;
    const lista =
      solicitud.accion === 'repartir_la_tarde' ? pendiente?.unidadesSinSeparar : pendiente?.horasSinProducir;
    const dias = elegidos(lista ?? [], solicitud);
    await devolverABorrador(this.dependencias, planilla, solicitud.motivo);
    return cadaUna(this.dependencias.unidadDeTrabajo, dias, (persona, dia) =>
      arreglarDestajo(this.salidas.destajo, dia, { persona, solicitud, contexto }),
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
    if (solicitud.accion === 'pagar_con_recargo')
      return this.salidas.arreglos.pagarConRecargo(dia, persona.horas, contexto);
    if (solicitud.accion === 'descanso_otro_dia')
      return this.salidas.arreglos.descansoOtroDia(dia, solicitud.otroDia, contexto);
    return this.salidas.arreglos.noTrabajo(dia, contexto);
  }
}

function arreglarDestajo(
  destajo: ArreglosDeDestajo,
  dia: PendienteDeDestajo,
  datos: { persona: PersonaPorResolver; solicitud: SolicitudDeDestajo; contexto: ContextoDelArreglo },
): Promise<void> {
  const { persona, solicitud, contexto } = datos;
  if (solicitud.accion === 'otra_labor') {
    return destajo.otraLabor(dia, { tarifa: persona.tarifa!, por: persona.por! }, contexto);
  }
  const cantidad = persona.cantidad!;
  if (solicitud.accion === 'anotar_lo_producido') {
    return destajo.anotarLoProducido(dia, { conceptoId: solicitud.conceptoId, cantidad }, contexto);
  }
  const motivo = solicitud.estimado ? `${contexto.motivo} (cantidad estimada)` : contexto.motivo;
  return destajo.repartirLaTarde(dia, { cantidad, horas: persona.horas }, { ...contexto, motivo });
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
