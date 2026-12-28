import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import type {
  LineaDeEventoDePlanilla,
  NetoDeEventoDePlanilla,
  PoliticasContablesEnElEvento,
} from '../../../../core/contratos/planilla.contratos.js';
import { EmbargoSinOrden } from '../../../dominio/errores-de-planilla.js';
import { costoPorTarjeta } from '../../../dominio/costo-por-tarjeta.js';
import { lineasDelEvento, type LineaParaElEvento } from '../../../dominio/eventos-de-planilla.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { CargoDeLinea } from '../../../dominio/provisiones/cargo-a-provisiones.js';
import type { ConsultasDeRecibos } from '../../puertos/puertos-de-recibos.js';
import type {
  PoliticaContable,
  PoliticasContables,
  RepositorioDeProvisiones,
} from '../../puertos/puertos-de-provisiones.js';
import { ProvisionadorDeLaPlanilla } from './provisionador-de-la-planilla.js';

type Consultas = Pick<
  ConsultasDeRecibos,
  'lineasParaElEvento' | 'relacionesLiquidadas' | 'netosParaElEvento' | 'embargosSinOrden'
>;

/** Lo que armar el evento de una planilla necesita: sus líneas, sus netos, las provisiones y la política contable. */
export interface DependenciasDelEvento {
  consultasDeRecibos: Consultas;
  provisiones: RepositorioDeProvisiones;
  politicasContables: PoliticasContables;
}

type TipoEnElEvento = EventosDominio['planilla.planilla_aprobada']['tipo'];

/** El aguinaldo todavía no tiene planilla propia en Contabilidad (PL-20d). */
const tipoEnElEvento = (tipo: PropiedadesDePlanilla['tipo']): TipoEnElEvento =>
  tipo === 'aguinaldo' ? 'ordinaria' : tipo;

/** Lo que aprobar y anular informan de la planilla: sus líneas agregadas y sus totales en centavos. */
function datosComunes(planilla: Readonly<PropiedadesDePlanilla>) {
  const { id, empresaId, numero, anio, tipo, fechaDeDevengo, mesDeSeguridadSocial } = planilla;
  return {
    empresaId: empresaId.valor,
    planillaId: id.valor,
    numero,
    anio,
    tipo: tipoEnElEvento(tipo),
    ...(planilla.periodoDePrestacion && { periodoDePrestacion: planilla.periodoDePrestacion }),
    fechaDeDevengo,
    mesDeSeguridadSocial,
    totales: {
      devengadoCentavos: aCentavos(planilla.totalDevengado),
      descuentosCentavos: aCentavos(planilla.totalDescuentos),
      netoCentavos: aCentavos(planilla.totalNeto),
      aportesCentavos: aCentavos(planilla.totalAportes),
      provisionesCentavos: aCentavos(planilla.totalProvisiones),
    },
  };
}

const politicasDelEvento = (politica: PoliticaContable): PoliticasContablesEnElEvento => ({
  registraProvisiones: politica.registrarProvisiones,
  asientaVentajaEconomica: politica.ventajaEconomica === 'asentar_contra_rol',
  separaNoDeducibles: politica.separarNoDeducibles,
  liberacionEnProduccion: politica.liberacionEnProduccion,
});

/** El neto por tercero, o una sola entrada sin tercero si la empresa pidió los sueldos por pagar agregados. */
function netosDelEvento(
  netos: readonly { terceroId: string; netoCentavos: number }[],
  detalle: PoliticaContable['detalleDeSueldosPorPagar'],
): NetoDeEventoDePlanilla[] {
  const porTercero = new Map<string | null, number>();
  for (const { terceroId, netoCentavos } of netos) {
    const llave = detalle === 'por_trabajador' ? terceroId : null;
    porTercero.set(llave, (porTercero.get(llave) ?? 0) + netoCentavos);
  }
  return [...porTercero.entries()]
    .filter(([, netoCentavos]) => netoCentavos > 0)
    .map(([terceroId, netoCentavos]) => ({ terceroId, netoCentavos }));
}

/**
 * Arma los eventos `planilla.planilla_aprobada` y `planilla.planilla_anulada` (PL-CT). Al aprobar calcula el cargo a la
 * provisión (C2) con el saldo de antes de la planilla y guarda lo hecho (devengo, cargo y liberación) en la misma
 * transacción; al anular lo invierte sin recalcular.
 */
export class ArmadorDelEventoDeLaPlanilla {
  private readonly provisionador: ProvisionadorDeLaPlanilla;

  constructor(private readonly dependencias: DependenciasDelEvento) {
    this.provisionador = new ProvisionadorDeLaPlanilla(dependencias.provisiones);
  }

  /**
   * El evento de la aprobación y, por tarjeta del día, lo que de él es mano de obra de Cultivos (PL-11b).
   * @throws EmbargoSinOrden si una línea de embargo no viene de un descuento programado.
   */
  async aprobada(operador: Operador, planilla: Readonly<PropiedadesDePlanilla>) {
    const { consultasDeRecibos, provisiones, politicasContables } = this.dependencias;
    const politica = await politicasContables.leer(operador, planilla.fechaDeDevengo);
    const planillaId = planilla.id.valor;
    const [sinOrden] = await consultasDeRecibos.embargosSinOrden(planillaId);
    if (sinOrden) throw new EmbargoSinOrden(sinOrden);
    const filas = await consultasDeRecibos.lineasParaElEvento(planillaId);
    const relacionesLiquidadas =
      planilla.tipo === 'finiquito' ? await consultasDeRecibos.relacionesLiquidadas(planillaId) : [];
    const plan = await this.provisionador.paraAprobar({
      fechaDeDevengo: planilla.fechaDeDevengo,
      periodo: { desde: planilla.desde, hasta: planilla.hasta },
      filas,
      politica,
      relacionesLiquidadas,
    });
    await provisiones.agregar({ planillaId, fecha: planilla.fechaDeDevengo }, plan.movimientos);
    const { cargos, liberaciones } = plan;
    const datos = await this.evento(planilla, { filas, politica, relacionesLiquidadas, cargos, liberaciones });
    const asentado = { cargos, liberaciones, politicas: datos.politicas };
    return { datos, costoDeTarjetas: costoPorTarjeta(filas, asentado) };
  }

  async anulada(operador: Operador, planilla: Readonly<PropiedadesDePlanilla>, fecha: string) {
    const { consultasDeRecibos, provisiones, politicasContables } = this.dependencias;
    const politica = await politicasContables.leer(operador, planilla.fechaDeDevengo);
    const planillaId = planilla.id.valor;
    const filas = await consultasDeRecibos.lineasParaElEvento(planillaId);
    const cargos = await this.provisionador.paraAnular({ planillaId, filas });
    await provisiones.reversar(planillaId);
    const relacionesLiquidadas =
      planilla.tipo === 'finiquito' ? await consultasDeRecibos.relacionesLiquidadas(planillaId) : [];
    const datos = await this.evento(planilla, { filas, politica, relacionesLiquidadas, cargos, liberaciones: [] });
    return { ...datos, fechaDeAnulacion: fecha };
  }

  private async evento(
    planilla: Readonly<PropiedadesDePlanilla>,
    datos: {
      filas: readonly LineaParaElEvento[];
      politica: PoliticaContable;
      relacionesLiquidadas: Awaited<ReturnType<Consultas['relacionesLiquidadas']>>;
      cargos: ReadonlyMap<number, CargoDeLinea>;
      liberaciones: PlanDeLiberaciones;
    },
  ) {
    const { filas, politica, relacionesLiquidadas, cargos, liberaciones } = datos;
    const lineas: LineaDeEventoDePlanilla[] = lineasDelEvento(filas, {
      detalleDeProvisiones: politica.detalleDeProvisiones,
      cargos,
    });
    const netos = await this.dependencias.consultasDeRecibos.netosParaElEvento(planilla.id.valor);
    return {
      ...datosComunes(planilla),
      lineas,
      relacionesLiquidadas,
      netos: netosDelEvento(netos, politica.detalleDeSueldosPorPagar),
      liberaciones,
      politicas: politicasDelEvento(politica),
    };
  }
}

type PlanDeLiberaciones = Awaited<ReturnType<ProvisionadorDeLaPlanilla['paraAprobar']>>['liberaciones'];
