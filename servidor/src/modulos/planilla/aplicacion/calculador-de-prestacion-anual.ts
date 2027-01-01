import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
import type { RecalculoDeDependientes } from '../dominio/ajuste-de-linea.js';
import type { ConceptoDeCalculo } from '../dominio/calculo/entrada.js';
import { ConceptoDeSistemaFaltante } from '../dominio/calculo/errores-de-calculo.js';
import { exigirPeriodoCerrado } from '../dominio/bono-14.js';
import { lineaDeComputo } from '../dominio/calculo/finiquito/recibo-de-finiquito.js';
import type { DatosDeDescuentosDelFiniquito } from '../dominio/calculo/finiquito/tipos-de-descuentos.js';
import { reciboDePrestacionAnual } from '../dominio/calculo/prestacion-anual/recibo-de-prestacion-anual.js';
import { DATOS_PATRONALES_POR_OMISION, empresaDeCalculo } from '../dominio/datos-patronales.js';
import { PlanillaSinRecibos } from '../dominio/errores-de-planilla.js';
import type { ArmadorDeDescuentosDelFiniquito } from './armador-de-descuentos-del-finiquito.js';
import type { Calculados, PersonaSinRecibo, ReciboDeLaPersona } from './calculados.js';
import type { ContextoDeLiquidacion } from './liquidacion-de-la-relacion.js';
import { personaDe } from './persona-del-finiquito.js';
import type { CalculoDeLasPersonas, PersonaDePrestacion } from './prestacion-anual/calculo-de-las-personas.js';
import type { PlanillaParaLeer } from './puertos/puertos-de-calculo.js';
import type { PoliticasDeDescuentosDelFiniquito } from './puertos/puertos-de-descuentos-del-finiquito.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import type { RepositorioDeDatosPatronales } from './puertos/repositorio-de-datos-patronales.js';

export interface DependenciasDelCalculadorDePrestacion {
  calculo: Pick<CalculoDeLasPersonas, 'de'>;
  cifras: Pick<LectorDeCifras, 'parametro'>;
  datosPatronales: Pick<RepositorioDeDatosPatronales, 'obtener'>;
  /** Mide los embargos de cada persona a la fecha de pago. */
  descuentos: Pick<ArmadorDeDescuentosDelFiniquito, 'armar'>;
  politicasDeDescuentos: PoliticasDeDescuentosDelFiniquito;
  reloj: Reloj;
}

/** Lo que comparten todos los recibos de la planilla. */
interface Comun {
  catalogo: ConceptoDeCalculo[];
  cuotas: ContextoDeLiquidacion['cuotas'];
  descuentos: Map<string, DatosDeDescuentosDelFiniquito>;
}

/** Por qué alguien del grupo no tiene recibo, o `null` si lo tiene. */
export const porQueNoSePaga = ({ computo }: PersonaDePrestacion): string | null => {
  if (computo === null) return 'sin_datos_para_calcular';
  return computo.monto === 0 ? 'prestacion_ya_pagada' : null;
};

function reciboDe(persona: PersonaDePrestacion, comun: Comun): ReciboDeLaPersona {
  const { relacion, computo, avisos } = persona;
  const { catalogo, cuotas, descuentos } = comun;
  const concepto = catalogo.find(({ claveDeSistema }) => claveDeSistema === computo!.prestacion);
  if (!concepto) throw new ConceptoDeSistemaFaltante(computo!.prestacion);
  const recibo = reciboDePrestacionAnual({
    linea: lineaDeComputo(computo!, concepto),
    cuotas: { ...cuotas, afiliadoIgss: relacion.afiliadoIgss, conceptos: catalogo },
    descuentos: descuentos.get(relacion.relacionId),
    avisos,
  });
  const suya = personaDe(relacion, []);
  const trabajador = { ...suya.trabajador, finDeLaRelacion: relacion.fechaDeFinReal };
  return { persona: { ...suya, trabajador }, recibo, computos: [computo!] };
}

/** La planilla especial de una prestación anual (PL-20c): un recibo por persona con saldo del período. */
export class CalculadorDePrestacionAnual {
  constructor(private readonly dependencias: DependenciasDelCalculadorDePrestacion) {}

  /**
   * @throws PeriodoDePrestacionAbierto, PlanillaFueraDeAlcance, o PlanillaSinRecibos si a nadie del grupo le falta nada.
   */
  async calcular(operador: Operador, planilla: PlanillaParaLeer): Promise<Calculados> {
    exigirPeriodoCerrado(planilla.periodoDePrestacion!, await this.dependencias.reloj.hoy(operador));
    const { personas, catalogo } = await this.dependencias.calculo.de(operador, planilla);
    const conPago = personas.filter((persona) => porQueNoSePaga(persona) === null);
    if (conPago.length === 0) throw new PlanillaSinRecibos();
    const comun = {
      catalogo,
      cuotas: await this.cuotas(planilla.hasta),
      descuentos: await this.descuentos(operador, { planilla, personas: conPago, catalogo }),
    };
    const sinRecibo = personas.flatMap((persona): PersonaSinRecibo[] => {
      const codigo = porQueNoSePaga(persona);
      return codigo === null ? [] : [{ trabajadorId: persona.relacion.trabajadorId, codigo }];
    });
    return { recibos: conPago.map((persona) => reciboDe(persona, comun)), sinRecibo };
  }

  /**
   * Ajustar una línea no recalcula nada: la prestación no cotiza. El ajuste solo baja la prestación y con un embargo en
   * el recibo no se ajusta (`exigirAjusteDePrestacion`).
   */
  recalculoDe(): RecalculoDeDependientes {
    return (lineas) => ({
      lineas: [...lineas],
      bajoElMinimo: false,
      avisosDeEmbargos: [],
      cuotaLaboralLegal: 0,
    });
  }

  private async descuentos(
    operador: Operador,
    datos: { planilla: PlanillaParaLeer; personas: PersonaDePrestacion[]; catalogo: ConceptoDeCalculo[] },
  ) {
    const { planilla, personas, catalogo } = datos;
    const { descuentos, politicasDeDescuentos, reloj } = this.dependencias;
    // Las cuotas del mes, los topes y lo que se retiene son los de la fecha de pago, no los del cierre.
    const relaciones = personas.map(({ relacion }) => ({ ...relacion, fechaDeFin: planilla.hasta }));
    const politica = await politicasDeDescuentos.leer(operador);
    return descuentos.armar(planilla, { relaciones, politica, catalogo, hoy: await reloj.hoy(operador) });
  }

  private async cuotas(fecha: string): Promise<ContextoDeLiquidacion['cuotas']> {
    const { cifras, datosPatronales } = this.dependencias;
    const valor = async (clave: Parameters<typeof cifras.parametro>[0]) => (await cifras.parametro(clave, fecha)).valor;
    const patronales = (await datosPatronales.obtener()) ?? DATOS_PATRONALES_POR_OMISION;
    return {
      empresa: empresaDeCalculo(patronales),
      parametros: {
        igssLaboralPct: await valor('igss_laboral_pct'),
        igssPatronalPct: await valor('igss_patronal_pct'),
        irtraPct: await valor('irtra_pct'),
        intecapPct: await valor('intecap_pct'),
      },
    };
  }
}
