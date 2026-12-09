import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { NumeracionDePlanilla } from '../../../dominio/planilla.js';
import { costoDelRecibo } from '../../../dominio/reparto-de-costo.js';
import { totalesDeLaPlanilla } from '../../../dominio/totales-de-planilla.js';
import { planillaParaLeerDe, type Calculados, type PersonaSinRecibo } from '../../calculador-de-planilla.js';
import { proyectarMontosDePlanilla, type PlanillaDto, type VistaDeMontos } from '../../dto/planilla.dto.js';
import type { PlanillaParaLeer } from '../../puertos/puertos-de-calculo.js';
import type { Intervencion } from '../../puertos/puertos-de-planillas.js';
import type { ReciboParaGuardar } from '../../puertos/puertos-de-recibos.js';
import { exigirAlcanceCompleto, exigirMontos, type DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { planillaParaModificar } from './dependencias-de-planillas.js';

/** Lo que responde calcular: la planilla con sus totales y quienes quedaron sin recibo. */
export interface ResultadoDelCalculoDeLaPlanilla {
  planilla: PlanillaDto;
  sinRecibo: PersonaSinRecibo[];
}

export class CalcularPlanilla {
  constructor(private readonly dependencias: DependenciasDeCalculo) {}

  /**
   * Calcula los recibos de una planilla en borrador (o la recalcula si ya está calculada): lee las personas con relación
   * en el período, arma la entrada del motor con la ley vigente a la fecha de devengo y guarda recibos, líneas, bases,
   * avisos y costo; toma las novedades del período y anota a quien calcula como interviniente (S1). Una complementaria
   * solo calcula lo que está pendiente (novedades que ninguna planilla tomó).
   * @throws MontosSinPermiso si el usuario no ve montos.
   * @throws PlanillaNoEditable si la planilla no es un borrador ni está calculada.
   * @throws PlanillaFueraDeAlcance si recalcula sin ver todos sus recibos.
   * @throws PlanillaSinRecibos si no hay a quién calcularle.
   * @throws ParametroSinVigencia si falta una cifra de la ley para la fecha de devengo.
   */
  ejecutar(
    operador: Operador,
    { planillaId, vista }: { planillaId: string; vista: VistaDeMontos },
  ): Promise<ResultadoDelCalculoDeLaPlanilla> {
    exigirMontos(vista);
    const { unidadDeTrabajo, planillas, consultas, aprobacion, calculador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = await planillaParaModificar(planillas, planillaId);
      planilla.exigirCalculable();
      await exigirAlcanceCompleto(aprobacion, planillaId);
      const propiedades = planilla.instantanea();
      const calculados = await calculador.calcular(operador, propiedades);
      await this.guardar(operador, { planilla: planillaParaLeerDe(propiedades), calculados });
      const totales = totalesDeLaPlanilla(calculados.recibos.map(({ recibo }) => recibo));
      planilla.marcarCalculada({ usuarioId: operador.usuarioId, en: new Date() }, totales);
      await planillas.guardar(planilla);
      const dto = await consultas.obtener(planillaId);
      return { planilla: proyectarMontosDePlanilla(dto, vista), sinRecibo: calculados.sinRecibo };
    });
  }

  /** Reemplaza los recibos de la planilla, toma sus novedades y anota a quienes intervinieron. */
  private async guardar(
    operador: Operador,
    { planilla, calculados }: { planilla: PlanillaParaLeer; calculados: Calculados },
  ): Promise<void> {
    const { recibos, cambios, intervinientes } = this.dependencias;
    const novedadIds = calculados.recibos.flatMap(({ persona }) => persona.novedades.map(({ id }) => id));
    await recibos.reemplazar(planilla, { recibos: await this.paraGuardar(planilla, calculados), novedadIds });
    const trabajadorIds = calculados.recibos.map(({ persona }) => persona.trabajadorId);
    const { cambios: delCalculo } = await cambios.desdeLaUltimaAprobada(planilla, trabajadorIds);
    const base = { planillaId: planilla.planillaId, localidadId: null, referenciaId: null };
    const propias: Intervencion = { ...base, usuarioId: operador.usuarioId, papel: 'calculo' };
    await intervinientes.anotar([
      propias,
      ...delCalculo.map((cambio): Intervencion => ({
        ...base,
        usuarioId: cambio.usuarioId,
        papel: cambio.papel,
        referenciaId: cambio.referenciaId ?? cambio.trabajadorId,
        localidadId: cambio.localidadId,
      })),
    ]);
  }

  /** Los recibos con su numeración (la que ya tenían al recalcular, o la siguiente del correlativo) y su costo. */
  private async paraGuardar(planilla: PlanillaParaLeer, calculados: Calculados): Promise<ReciboParaGuardar[]> {
    const { recibos, correlativos } = this.dependencias;
    const previos = await recibos.numerosDeLaPlanilla(planilla.planillaId);
    const resultado: ReciboParaGuardar[] = [];
    for (const { persona, recibo } of calculados.recibos) {
      const numeracion: NumeracionDePlanilla =
        previos.get(persona.trabajadorId) ?? (await correlativos.siguiente('planilla.recibos', planilla.hasta));
      const costo = costoDelRecibo(recibo, {
        destino: persona.destinoDelCosto,
        localidadId: persona.localidadId,
        departamentoId: persona.departamentoId,
      });
      resultado.push({ persona, numeracion, recibo, costo });
    }
    return resultado;
  }
}
