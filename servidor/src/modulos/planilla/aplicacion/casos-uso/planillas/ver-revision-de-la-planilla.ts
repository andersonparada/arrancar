import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { RevisionDeLaPlanillaDto } from '../../dto/revision-de-la-planilla.dto.js';
import type { PoliticaDeAprobacionLeida } from '../../puertos/puertos-de-calculo.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { planillaExistente } from './dependencias-de-planillas.js';
import { vistaDeDestajo } from './vista-de-destajo.js';
import { datosIncompletosDe } from './revision-de-datos-incompletos.js';
import { comisionesProvisionalesDe } from './revision-de-comisiones.js';
import { personasSinIgssDe } from './revision-sin-igss.js';
import { planillaConDias, porFecha, recargosPorFecha } from './vista-de-dias-comunes.js';

export class VerRevisionDeLaPlanilla {
  constructor(private readonly dependencias: DependenciasDeCalculo) {}

  /** Solo consulta. @throws RecursoNoEncontrado si no ve la planilla. */
  ejecutar(operador: Operador, planillaId: string, vista: { verMontos: boolean }): Promise<RevisionDeLaPlanillaDto> {
    const { unidadDeTrabajo, planillas, politicas, revision, aprobacion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = (await planillaExistente(planillas, planillaId)).instantanea();
      const politica = await politicas.paraAprobar(operador);
      return {
        diasSinAnotar: await revision.diasSinAnotar(operador, planilla, politica.semanasDeFinDeSemana),
        exigeMotivoDeDias: politica.exigirMotivoDiasSinAnotar,
        laboresSinDestino: await revision.laboresSinDestino(operador, planilla),
        personasSinIgss: await personasSinIgssDe(this.dependencias, planilla),
        exigeMotivoSinIgss: politica.exigirMotivoSinIgss,
        localidadesSinDepartamento: await aprobacion.localidadesSinDepartamento(planillaId),
        diasEnDescanso: await this.diasEnDescanso(operador, planilla, vista.verMontos),
        ...(await this.destajo(planilla, { verMontos: vista.verMontos, reparto: politica.repartoDeLaTarde })),
        recargosEnDiaComun: await this.recargosEnDiaComun(planilla),
        asuetosSinPagar: await this.asuetosSinPagar(operador, planilla, vista.verMontos),
        conceptoParaElRecargo: await this.dependencias.asuetos.conceptoParaElRecargo(),
        prestacionesDeMas: await this.prestacionesDeMas(operador, planilla, vista.verMontos),
        exigeMotivoPrestacionDeMas: politica.exigirMotivoPrestacionDeMas,
        ...(await this.porExplicar(planilla, politica)),
        ...(await this.asuetosPorVenir(operador, planilla, politica.asuetoPorVenir)),
      };
    });
  }

  /** Lo que además pide un motivo: datos incompletos y comisiones sin la historia completa. */
  private async porExplicar(planilla: Readonly<PropiedadesDePlanilla>, politica: PoliticaDeAprobacionLeida) {
    const provisionales = await comisionesProvisionalesDe(this.dependencias, planilla);
    return {
      datosIncompletos: await datosIncompletosDe(this.dependencias, planilla),
      exigeMotivoDatosIncompletos: politica.exigirMotivoDatosIncompletos,
      comisionesProvisionales: provisionales.map(({ nombre }) => nombre),
    };
  }

  /** Solo de una planilla por aprobar: a cuántas personas les paga cada asueto que no ha llegado. */
  private async asuetosPorVenir(
    operador: Operador,
    { id, estado }: Readonly<PropiedadesDePlanilla>,
    reglaDeAsuetoPorVenir: PoliticaDeAprobacionLeida['asuetoPorVenir'],
  ) {
    const { asuetos, reloj } = this.dependencias;
    const porVenir = estado === 'calculada' ? await asuetos.porVenir(id.valor, await reloj.hoy(operador)) : [];
    const asuetosPorVenir = porVenir.map(({ fecha, personas }) => ({ fecha, personas: personas.length }));
    return { asuetosPorVenir, reglaDeAsuetoPorVenir };
  }

  /** Los días comunes en asueto o descanso: por resolver o, en una aprobada, lo que se pagó sin recargo. */
  private async diasEnDescanso(operador: Operador, propiedades: Readonly<PropiedadesDePlanilla>, verMontos: boolean) {
    const planilla = planillaConDias(propiedades);
    if (!planilla) return [];
    const dias = await this.dependencias.diasComunes.de(planilla);
    const hoy = await this.dependencias.reloj.hoy(operador);
    return porFecha(dias, { conDiferencia: planilla.aprobada && verMontos, hoy });
  }

  /** Lo trabajado a destajo que falta decir (PL-MED). */
  private async destajo(
    propiedades: Readonly<PropiedadesDePlanilla>,
    { verMontos, reparto }: { verMontos: boolean; reparto: 'por_horas' | 'sin_propuesta' },
  ) {
    const planilla = planillaConDias(propiedades);
    const pendiente = planilla ? await this.dependencias.destajo.de(planilla) : null;
    const proponerReparto = reparto === 'por_horas';
    const conDiferencia = verMontos && proponerReparto && planilla?.aprobada === true;
    return { ...vistaDeDestajo(pendiente, { conDiferencia, conMontos: verMontos }), proponerReparto };
  }

  private async recargosEnDiaComun(propiedades: Readonly<PropiedadesDePlanilla>) {
    const planilla = planillaConDias(propiedades);
    return planilla ? recargosPorFecha(await this.dependencias.recargos.de(planilla)) : [];
  }

  /** A quién le faltó un asueto de la empresa en una aprobada; las cifras, solo a quien ve montos. */
  private async asuetosSinPagar(operador: Operador, planilla: Readonly<PropiedadesDePlanilla>, verMontos: boolean) {
    const faltantes = await this.dependencias.asuetos.sinPagar(operador, planilla);
    return faltantes.map(({ trabajadorId, nombre, asueto, septimo }) => ({
      trabajadorId,
      nombre,
      ...(verMontos && { asueto: deCentavos(asueto), septimo: deCentavos(septimo) }),
    }));
  }

  /** Las cifras, solo a quien ve montos. Solo de una planilla por aprobar. */
  private async prestacionesDeMas(operador: Operador, planilla: Readonly<PropiedadesDePlanilla>, verMontos: boolean) {
    if (planilla.estado !== 'calculada') return [];
    const excesos = await this.dependencias.prestacionesDeMas.de(operador, planilla);
    return excesos.map(({ relacionId: _, corresponde, pagado, ...exceso }) => ({
      ...exceso,
      sinCalculo: corresponde === null,
      ...(verMontos && {
        corresponde: corresponde === null ? null : deCentavos(corresponde),
        pagado: deCentavos(pagado),
      }),
    }));
  }
}
