import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { lineasDelAsuetoDe } from '../dominio/calculo/asueto-de-comision.js';
import type { ConceptoDeCalculo, ConfiguracionDeCalculo } from '../dominio/calculo/entrada.js';
import { avisosDelAsuetoDelFiniquito, contextoDelFiniquito } from '../dominio/calculo/finiquito/asueto-de-comision.js';
import { esComision } from '../dominio/calculo/comision.js';
import {
  mesDe,
  periodoDeLaComision,
  type ComisionGanada,
  type HistoriaDeComisiones,
} from '../dominio/calculo/periodo-ganado.js';
import type { AvisoDeRecibo, LineaCalculada } from '../dominio/calculo/salida.js';
import { sumarDias } from '../dominio/periodos-de-planilla.js';
import type { HistoriaDeLasComisiones } from './historia-de-comisiones.js';
import { lineasDeNovedades, type DatosDeLaRelacion } from './liquidacion-de-la-relacion.js';
import type { PlanillaParaLeer, PoliticasDeLaPlanilla } from './puertos/puertos-de-calculo.js';
import type { NovedadDeFiniquito, RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';
import type { RepositorioGruposDePago } from './puertos/repositorio-grupos-de-pago.js';
import { grupoExistente } from './casos-uso/planillas/dependencias-de-planillas.js';

/** Los asuetos de comisiones anteriores se miran dos años atrás (prescripción). */
const DIAS_QUE_SE_MIRAN = 730;

export interface AsuetoDelFiniquito {
  lineas: LineaCalculada[];
  avisos: AvisoDeRecibo[];
}

export interface DependenciasDelAsuetoDelFiniquito {
  historia: Pick<HistoriaDeLasComisiones, 'de'>;
  politicas: Pick<PoliticasDeLaPlanilla, 'paraCalcular'>;
  grupos: RepositorioGruposDePago;
}

interface PorAgregar {
  relaciones: readonly RelacionPorLiquidar[];
  propios: ReadonlyMap<string, DatosDeLaRelacion>;
  catalogo: readonly ConceptoDeCalculo[];
}

interface Comun {
  configuracion: ConfiguracionDeCalculo;
  fechaAncla: string;
  catalogo: readonly ConceptoDeCalculo[];
}

/** Las comisiones anotadas en el finiquito con los días en que se ganaron; sin decirlo, su mes. */
function comisionesAnotadasEn(
  novedades: readonly NovedadDeFiniquito[],
  catalogo: readonly ConceptoDeCalculo[],
): ComisionGanada[] {
  return lineasDeNovedades(novedades, catalogo).flatMap((linea, i) => {
    const novedad = novedades[i]!;
    if (!esComision(linea)) return [];
    const periodo = periodoDeLaComision(novedad, mesDe(novedad.fecha));
    return [{ periodo, monto: linea.monto, diasDeclarados: novedad.diasTrabajados ?? null }];
  });
}

/**
 * El asueto de la comisión en el finiquito (PL-COM-d): la misma cuenta de la planilla, cortada en la fecha de fin, sobre
 * las comisiones anotadas en él. Lo de comisiones anteriores solo se avisa.
 */
export class AsuetoDeComisionDelFiniquito {
  constructor(private readonly dependencias: DependenciasDelAsuetoDelFiniquito) {}

  /** Los mismos datos de cada relación, con su asueto. */
  async agregar(
    operador: Operador,
    planilla: PlanillaParaLeer,
    { relaciones, propios, catalogo }: PorAgregar,
  ): Promise<Map<string, DatosDeLaRelacion>> {
    const { politicas, grupos } = this.dependencias;
    const { configuracion } = await politicas.paraCalcular(operador);
    const grupo = (await grupoExistente(grupos, planilla.grupoDePagoId)).instantanea();
    const comun = { configuracion, fechaAncla: grupo.fechaAncla, catalogo };
    const resultado = new Map(propios);
    for (const relacion of relaciones) {
      const suyos = propios.get(relacion.relacionId)!;
      const historia = await this.historiaDe(planilla.planillaId, relacion);
      const asueto = historia && this.asuetoDe(relacion, { novedades: suyos.novedades, historia, comun });
      resultado.set(relacion.relacionId, { ...suyos, asueto });
    }
    return resultado;
  }

  private async historiaDe(planillaId: string, relacion: RelacionPorLiquidar) {
    const { trabajadorId, localidadId, esMadre, fechaDeFin } = relacion;
    const rango = { desde: sumarDias(fechaDeFin, -DIAS_QUE_SE_MIRAN), hasta: fechaDeFin };
    const historias = await this.dependencias.historia.de(planillaId, [{ trabajadorId, localidadId, esMadre }], rango);
    return historias.get(trabajadorId);
  }

  private asuetoDe(
    relacion: RelacionPorLiquidar,
    datos: { novedades: readonly NovedadDeFiniquito[]; historia: HistoriaDeComisiones; comun: Comun },
  ): AsuetoDelFiniquito {
    const { novedades, historia, comun } = datos;
    const suyas = novedades.filter(({ fecha }) => fecha <= relacion.fechaDeFin);
    const anotadas = comisionesAnotadasEn(suyas, comun.catalogo);
    const contexto = contextoDelFiniquito(relacion, { ...comun, historia });
    return {
      lineas: lineasDelAsuetoDe(contexto, anotadas),
      avisos: avisosDelAsuetoDelFiniquito(contexto, anotadas),
    };
  }
}
