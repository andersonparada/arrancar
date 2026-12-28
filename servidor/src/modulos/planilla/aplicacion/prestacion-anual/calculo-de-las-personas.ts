import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { computoDelPeriodo } from '../../dominio/calculo/finiquito/aguinaldo-y-bono-14.js';
import type { ComputoDeFiniquito } from '../../dominio/calculo/finiquito/tipos.js';
import { avisosDeLaPrestacionAnual } from '../../dominio/calculo/prestacion-anual/avisos-de-la-prestacion.js';
import type { ConceptoDeCalculo } from '../../dominio/calculo/entrada.js';
import {
  hayPruebaDelPeriodo,
  loPagadoCubreElPeriodo,
  sePuedeCalcularElPeriodo,
} from '../../dominio/calculo/prestacion-anual/prueba-del-periodo.js';
import type { AvisoDeRecibo } from '../../dominio/calculo/salida.js';
import { PlanillaFueraDeAlcance } from '../../dominio/errores-de-planilla.js';
import { leerCifrasDeFiniquito } from '../armador-de-finiquito.js';
import { entradaDeLaRelacion } from '../liquidacion-de-la-relacion.js';
import type { LectorDeCifras } from '../lector-de-cifras.js';
import type { LectorDeConceptosDeCalculo, PlanillaParaLeer } from '../puertos/puertos-de-calculo.js';
import type {
  HistorialDeLaPersona,
  LectorDeHistorialDeFiniquito,
  PoliticasDeFiniquito,
} from '../puertos/puertos-de-finiquito.js';
import type {
  PoliticasContables,
  RepositorioDeProvisiones,
  SaldoDeProvision,
} from '../puertos/puertos-de-provisiones.js';
import type { CargaInicial } from '../puertos/puertos-de-saldos-iniciales.js';
import type { Reloj } from '../../../core/compartido/aplicacion/reloj.js';
import { cortesDelPeriodoCerrado } from '../casos-uso/planillas/reparto-de-provisiones.js';
import { porTurnos } from '../relaciones-por-turnos.js';
import {
  cierreDe,
  type LectorDeDatosFaltantes,
  type LectorDeRelacionesDePrestacion,
  type RelacionDePrestacion,
} from './puertos.js';

export interface DependenciasDelCalculoDeLasPersonas {
  relaciones: Pick<LectorDeRelacionesDePrestacion, 'leer' | 'idsDeTodas'>;
  historial: Pick<LectorDeHistorialDeFiniquito, 'historial'>;
  saldos: Pick<RepositorioDeProvisiones, 'saldos'>;
  conceptos: Pick<LectorDeConceptosDeCalculo, 'todos'>;
  politicas: PoliticasDeFiniquito;
  cifras: Pick<LectorDeCifras, 'parametro'>;
  faltantes: LectorDeDatosFaltantes;
  cargaInicial: CargaInicial;
  politicasContables: Pick<PoliticasContables, 'leer'>;
  reloj: Pick<Reloj, 'hoy'>;
}

/** Lo que del período le toca a una persona. Sin cómputo no hay de dónde calcularle. */
export interface PersonaDePrestacion {
  relacion: RelacionDePrestacion;
  computo: ComputoDeFiniquito | null;
  avisos: AvisoDeRecibo[];
}

export interface PersonasDeLaPrestacion {
  personas: PersonaDePrestacion[];
  catalogo: ConceptoDeCalculo[];
}

/** Lo leído una vez para todas. */
interface Leido {
  historiales: Map<string, HistorialDeLaPersona>;
  saldos: readonly SaldoDeProvision[];
  sinOrdinaria: Set<string>;
  sinGoce: Set<string>;
  inicioDeLaEmpresa: string | null;
  referencia: string;
  contexto: Parameters<typeof entradaDeLaRelacion>[1]['contexto'];
}

const provisionadoDe = (saldos: readonly SaldoDeProvision[], relacionId: string): number =>
  Math.max(0, saldos.find((saldo) => saldo.relacionId === relacionId && saldo.tipo === 'bono_14')?.saldoCentavos ?? 0);

function computoDeLaPersona(relacion: RelacionDePrestacion, leido: Leido, inicio: string) {
  const historial = leido.historiales.get(relacion.trabajadorId)!;
  const entrada = entradaDeLaRelacion(relacion, {
    contexto: leido.contexto,
    propios: { historial, novedades: [] },
  });
  const { inicioDeLaEmpresa, referencia } = leido;
  if (!sePuedeCalcularElPeriodo(entrada, { inicio, inicioDeLaEmpresa, referencia })) return { entrada, computo: null };
  const provisionado = provisionadoDe(leido.saldos, relacion.relacionId);
  return { entrada, computo: computoDelPeriodo({ prestacion: 'bono_14', inicio, provisionado }, entrada) };
}

function personaDelPeriodo(relacion: RelacionDePrestacion, leido: Leido, planilla: PlanillaParaLeer) {
  const inicio = planilla.periodoDePrestacion!;
  const { entrada, computo } = computoDeLaPersona(relacion, leido, inicio);
  if (computo === null) return { relacion, computo, avisos: [] };
  const avisos = avisosDeLaPrestacionAnual({
    computo,
    loPagadoCubreElPeriodo: loPagadoCubreElPeriodo(entrada, inicio),
    hayPruebaDelPeriodo: hayPruebaDelPeriodo(entrada, inicio),
    ordinariaSinAprobar: leido.sinOrdinaria.has(relacion.trabajadorId),
    permisoSinGoce: leido.sinGoce.has(relacion.trabajadorId),
    fechaDePago: planilla.hasta,
  });
  return { relacion, computo, avisos };
}

/** Las que el usuario ve son exactamente las de la planilla: no basta con que sumen lo mismo. */
function sonLasMismas(vistas: readonly RelacionDePrestacion[], todas: readonly string[]): boolean {
  const ids = new Set(todas);
  return vistas.length === ids.size && vistas.every(({ relacionId }) => ids.has(relacionId));
}

/**
 * Lo que corresponde del período a cada persona del grupo, con la misma cuenta del finiquito (`computoDelPeriodo`): lo
 * usan la planilla, su resumen y la revisión antes de aprobar (PL-20c).
 */
export class CalculoDeLasPersonas {
  constructor(private readonly dependencias: DependenciasDelCalculoDeLasPersonas) {}

  /** @throws PlanillaFueraDeAlcance si el usuario no ve a todas las personas del grupo. */
  async de(operador: Operador, planilla: PlanillaParaLeer): Promise<PersonasDeLaPrestacion> {
    const { relaciones, conceptos } = this.dependencias;
    const lista = await relaciones.leer(planilla);
    if (!sonLasMismas(lista, await relaciones.idsDeTodas(planilla))) throw new PlanillaFueraDeAlcance();
    const catalogo = await conceptos.todos();
    const leido = await this.leer(operador, { planilla, lista, catalogo });
    return { personas: lista.map((relacion) => personaDelPeriodo(relacion, leido, planilla)), catalogo };
  }

  private async leer(
    operador: Operador,
    datos: { planilla: PlanillaParaLeer; lista: RelacionDePrestacion[]; catalogo: ConceptoDeCalculo[] },
  ): Promise<Leido> {
    const { planilla, lista, catalogo } = datos;
    const { politicas, cifras, cargaInicial, reloj } = this.dependencias;
    const inicio = planilla.periodoDePrestacion!;
    const cierre = cierreDe(planilla);
    const ids = lista.map(({ trabajadorId }) => trabajadorId);
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    const hoy = await reloj.hoy(operador);
    return {
      historiales: await this.historiales(planilla.planillaId, lista),
      saldos: await this.provisionado(operador, planilla, lista),
      ...(await this.loQueFalta(ids, { desde: fechaDeInicio ?? inicio, inicio, cierre })),
      inicioDeLaEmpresa: fechaDeInicio,
      referencia: hoy > planilla.hasta ? hoy : planilla.hasta,
      contexto: {
        politica: await politicas.leer(operador),
        catalogo,
        cifras: await leerCifrasDeFiniquito(cifras, planilla.hasta),
      },
    };
  }

  /**
   * Lo provisionado del período que queda por cargar, leído como lo lee el cargo de la planilla: los devengos hasta el
   * cierre menos todo lo cargado hasta la fecha de pago.
   */
  private async provisionado(operador: Operador, planilla: PlanillaParaLeer, lista: RelacionDePrestacion[]) {
    const { saldos, politicasContables } = this.dependencias;
    const { registrarProvisiones } = await politicasContables.leer(operador);
    const cierre = cierreDe(planilla);
    return saldos.saldos({
      relacionIds: lista.map(({ relacionId }) => relacionId),
      al: planilla.provisionAl ?? planilla.hasta,
      cortes: { ...cortesDelPeriodoCerrado(cierre), bono14: cierre },
      cadena: true,
      soloContables: registrarProvisiones,
    });
  }

  /** Lo que falta se busca desde que la empresa lleva aquí su planilla: lo anterior va en el saldo inicial. */
  private async loQueFalta(ids: string[], datos: { desde: string; inicio: string; cierre: string }) {
    const { faltantes } = this.dependencias;
    const desde = datos.desde > datos.inicio ? datos.desde : datos.inicio;
    const rango = { desde, hasta: datos.cierre };
    return {
      sinOrdinaria: await faltantes.sinOrdinariaAprobada(ids, rango),
      sinGoce: await faltantes.conPermisoSinGoce(ids, { desde: datos.inicio, hasta: datos.cierre }),
    };
  }

  private async historiales(planillaId: string, lista: RelacionDePrestacion[]) {
    const resultado = new Map<string, HistorialDeLaPersona>();
    for (const turno of porTurnos(lista)) {
      const leidos = await this.dependencias.historial.historial(
        planillaId,
        turno.map(({ trabajadorId }) => trabajadorId),
        turno.map(({ relacionId }) => relacionId),
      );
      for (const [trabajadorId, historial] of leidos) resultado.set(trabajadorId, historial);
    }
    return resultado;
  }
}
