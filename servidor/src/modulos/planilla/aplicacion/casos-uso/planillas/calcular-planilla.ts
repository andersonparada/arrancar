import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { NumeracionDePlanilla, PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import { exigirDiasCompletos } from '../../../dominio/dias-de-cuadrilla/dias-al-aprobar.js';
import { costoDelRecibo } from '../../../dominio/reparto-de-costo.js';
import { totalesDeLaPlanilla } from '../../../dominio/totales-de-planilla.js';
import { planillaParaLeerDe, type Calculados, type PersonaSinRecibo } from '../../calculador-de-planilla.js';
import { proyectarMontosDePlanilla, type PlanillaDto, type VistaDeMontos } from '../../dto/planilla.dto.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { PlanillaParaLeer } from '../../puertos/puertos-de-calculo.js';
import type { Intervencion } from '../../puertos/puertos-de-planillas.js';
import type { ReciboParaGuardar } from '../../puertos/puertos-de-recibos.js';
import { exigirAlcanceCompleto, exigirMontos, type DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { avisosDeLevantamientos } from './avisos-de-levantamiento.js';
import { intervencionesDeCambios } from './intervenciones-de-cambios.js';
import { exigirOriginalVigente, planillaParaModificar } from './dependencias-de-planillas.js';

/** Lo que responde calcular: la planilla con sus totales y quienes quedaron sin recibo. */
export interface ResultadoDelCalculoDeLaPlanilla {
  planilla: PlanillaDto;
  sinRecibo: PersonaSinRecibo[];
  /** Cuántas líneas ajustadas a mano tenía la planilla y se descartaron al recalcular (el cálculo parte de cero). */
  ajustesDescartados: number;
  /** Lo que conviene revisar antes de aprobar (un levantamiento que todavía no detiene la retención). */
  advertencias: AvisoDePago[];
}

export class CalcularPlanilla {
  constructor(private readonly dependencias: DependenciasDeCalculo) {}

  /**
   * Calcula los recibos de una planilla en borrador (o la recalcula si ya está calculada): lee las personas con relación
   * en el período, arma la entrada del motor con la ley vigente a la fecha de devengo y guarda recibos, líneas, bases,
   * avisos y costo; toma las novedades del período y anota a quien calcula como interviniente (S1). Una complementaria
   * solo calcula lo que está pendiente (novedades que ninguna planilla tomó). Si ya había líneas ajustadas a mano, el
   * recálculo las descarta y la respuesta dice cuántas (`ajustesDescartados`).
   * @throws MontosSinPermiso si el usuario no ve montos.
   * @throws PlanillaNoEditable si la planilla no es un borrador ni está calculada.
   * @throws OriginalDeLaComplementariaNoVigente si es una complementaria y su original ya no está aprobada ni pagada.
   * @throws PlanillaFueraDeAlcance si recalcula sin ver todos sus recibos.
   * @throws PlanillaSinRecibos si no hay a quién calcularle.
   * @throws DiasPorCompletar si a un día de cuadrilla le falta un precio, un jornal, una cantidad o una labor.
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
      await exigirOriginalVigente(planillas, planilla.instantanea());
      await exigirAlcanceCompleto(aprobacion, planillaId);
      const propiedades = planilla.instantanea();
      await this.exigirDias(propiedades);
      const ajustesDescartados = await this.dependencias.recibos.contarAjustes(planillaId);
      const embargos = { verEmbargos: vista.verEmbargos === true };
      const calculados = await calculador.calcular(operador, propiedades, embargos);
      await this.guardar(operador, { planilla: planillaParaLeerDe(propiedades), calculados });
      const totales = totalesDeLaPlanilla(calculados.recibos.map(({ recibo }) => recibo));
      planilla.marcarCalculada({ usuarioId: operador.usuarioId, en: new Date() }, totales);
      await planillas.guardar(planilla);
      const dto = proyectarMontosDePlanilla(await consultas.obtener(planillaId), vista);
      const advertencias = await this.avisos(operador, { planillaId, vista });
      return { planilla: dto, sinRecibo: calculados.sinRecibo, ajustesDescartados, advertencias };
    });
  }

  private async avisos(operador: Operador, datos: { planillaId: string; vista: VistaDeMontos }) {
    const { descuentos, reloj } = this.dependencias;
    const consulta = { planillaId: datos.planillaId, verEmbargos: datos.vista.verEmbargos };
    return avisosDeLevantamientos(descuentos, { ...consulta, hoy: await reloj.hoy(operador) });
  }

  /** El finiquito no se detiene entero: deja fuera a la persona con días pendientes y sigue con las demás. */
  private async exigirDias({ id, tipo }: Readonly<PropiedadesDePlanilla>): Promise<void> {
    if (tipo === 'finiquito') return;
    exigirDiasCompletos('calcular', await this.dependencias.diasDeCuadrilla.pendientes(id.valor));
  }

  /** Reemplaza los recibos de la planilla, toma sus novedades y anota a quienes intervinieron. */
  private async guardar(
    operador: Operador,
    { planilla, calculados }: { planilla: PlanillaParaLeer; calculados: Calculados },
  ): Promise<void> {
    const { recibos, cambios, intervinientes } = this.dependencias;
    const novedadIds = calculados.recibos.flatMap(({ persona }) => persona.novedades.map(({ id }) => id));
    await recibos.reemplazar(planilla, { recibos: await this.paraGuardar(planilla, calculados), novedadIds });
    await this.dependencias.embargosDelFiniquito.anotarConsiderados(planilla.planillaId);
    const trabajadorIds = calculados.recibos.map(({ persona }) => persona.trabajadorId);
    const { cambios: delCalculo } = await cambios.desdeLaUltimaAprobada(planilla, trabajadorIds, { verMontos: true });
    const propias: Intervencion = {
      planillaId: planilla.planillaId,
      usuarioId: operador.usuarioId,
      papel: 'calculo',
      referenciaId: null,
      localidadId: null,
    };
    await intervinientes.anotar([propias, ...intervencionesDeCambios(planilla.planillaId, delCalculo)]);
  }

  /** Los recibos con su numeración (la que ya tenían al recalcular, o la siguiente del correlativo) y su costo. */
  private async paraGuardar(planilla: PlanillaParaLeer, calculados: Calculados): Promise<ReciboParaGuardar[]> {
    const { recibos, correlativos } = this.dependencias;
    const previos = await recibos.numerosDeLaPlanilla(planilla.planillaId);
    const resultado: ReciboParaGuardar[] = [];
    for (const { persona, recibo, computos, periodo } of calculados.recibos) {
      // En un finiquito una persona puede tener dos recibos: cada uno conserva el número de su relación.
      const previo = previos.find((otro) =>
        planilla.tipo === 'finiquito'
          ? otro.relacionId === persona.relacionId
          : otro.trabajadorId === persona.trabajadorId,
      );
      const numeracion: NumeracionDePlanilla = previo
        ? { numero: previo.numero, anio: previo.anio }
        : await correlativos.siguiente('planilla.recibos', planilla.hasta);
      const costo = costoDelRecibo(recibo, {
        destino: persona.destinoDelCosto,
        localidadId: persona.localidadId,
        departamentoId: persona.departamentoId,
      });
      resultado.push({ persona, numeracion, recibo, costo, computos, periodo });
    }
    return resultado;
  }
}
