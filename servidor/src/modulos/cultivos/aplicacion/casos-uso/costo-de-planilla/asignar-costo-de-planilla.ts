import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LineaDeCostoDePlanilla } from '../../../../core/contratos/cultivos.contratos.js';
import type * as contrato from '../../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { netoDe, partirEntreLabores, type ImportesDePlanilla } from '../../../dominio/costo-de-planilla.js';
import { laborDeLaPlanillaNoVisible } from '../../../dominio/errores-de-labores-del-dia.js';
import { CostoDePlanillaAsignado } from '../../../dominio/eventos.js';
import type { CostoDePlanillaNuevo, LaborConCosto } from '../../puertos/costos-de-planilla.js';
import { lineasDe } from './lineas-del-evento.js';
import { siembrasTomadas, type DependenciasDelCostoDePlanilla } from './dependencias.js';

interface Cargo {
  costo: CostoDePlanillaNuevo;
  labor: LaborConCosto | null;
}

export class AsignarCostoDePlanilla {
  constructor(private readonly dependencias: DependenciasDelCostoDePlanilla) {}

  /**
   * Carga a cada siembra lo que Contabilidad asentó como mano de obra suya al aprobar la planilla; lo del trabajo común
   * del campo va a la bolsa de su finca. Lo de una siembra ya cerrada queda en variación: no entra a su auxiliar ni
   * cambia lo que ya se cosechó. Corre en la transacción de la aprobación.
   * @throws LaborDelDiaRechazada si no se encuentra la labor de una tarjeta.
   */
  async ejecutar(
    operador: Operador,
    orden: contrato.OrdenDeCostoDePlanilla,
  ): Promise<{ asignadas: number; siembrasCerradas: string[] }> {
    const cargos = await this.cargosDe(operador, orden);
    const enSiembras = cargos.flatMap(({ labor }) => labor?.cicloId ?? []);
    const ciclos = await siembrasTomadas(this.dependencias.ciclos, enSiembras);
    await this.bloquearLasBolsas(cargos);
    const tratados = cargos.map((cargo) => conTratamiento(cargo, ciclos));
    for (const cargo of tratados) await this.guardar(cargo, ciclos);
    await this.publicar(operador, orden, lineasDe(tratados, ciclos));
    const cerradas = [...ciclos.values()].filter((ciclo) => !ciclo.estaAbierto());
    return { asignadas: cargos.length, siembrasCerradas: cerradas.map((ciclo) => ciclo.instantanea().nombre) };
  }

  private async cargosDe(operador: Operador, orden: contrato.OrdenDeCostoDePlanilla): Promise<Cargo[]> {
    const enSiembra = orden.tarjetas.filter(({ comun }) => !comun).map(({ laborDelDiaId }) => laborDelDiaId);
    const labores = await this.dependencias.costos.laboresDe(enSiembra);
    return orden.tarjetas.flatMap((tarjeta) => {
      const suyas = labores.filter(({ laborDelDiaId }) => laborDelDiaId === tarjeta.laborDelDiaId);
      if (!tarjeta.comun && suyas.length === 0) throw laborDeLaPlanillaNoVisible();
      return repartir(tarjeta, suyas).map(({ labor, importes }) => ({
        labor,
        costo: filaDe({ operador, orden, tarjeta }, labor, importes),
      }));
    });
  }

  private async bloquearLasBolsas(cargos: readonly Cargo[]): Promise<void> {
    const comunes = cargos.filter(({ labor }) => labor === null).map(({ costo }) => costo.localidadId);
    for (const localidadId of [...new Set(comunes)].sort()) await this.dependencias.bolsa.bloquear(localidadId);
  }

  private async guardar({ costo, labor }: Cargo, ciclos: Map<string, Ciclo>): Promise<void> {
    const origenId = await this.dependencias.costos.agregar(costo);
    const montoCentavos = netoDe(costo);
    if (!labor || montoCentavos === 0 || costo.tratamiento === 'a_variacion') return;
    const ciclo = ciclos.get(labor.cicloId)!;
    const { empresaId, localidadId, fecha, fechaDelHecho } = costo;
    const { cicloId, rubroId, parcelaId } = labor;
    const fila = { empresaId, cicloId, localidadId, fecha, fechaDelHecho, rubroId, parcelaId, montoCentavos };
    await this.dependencias.auxiliar.agregar({ ...fila, origen: 'planilla', origenId, esReversa: false });
    if (ciclo.ponerEnCurso()) await this.dependencias.ciclos.guardar(ciclo);
  }

  private async publicar(
    operador: Operador,
    { planillaId, fecha }: contrato.OrdenDeCostoDePlanilla,
    lineas: LineaDeCostoDePlanilla[],
  ): Promise<void> {
    if (lineas.length === 0) return;
    const datos = { empresaId: operador.empresaId, planillaId, fecha, lineas };
    await this.dependencias.publicadorDeEventos.publicar([new CostoDePlanillaAsignado(datos)]);
  }
}

/** Lo de una siembra que ya no está abierta va a variación; lo común, siempre a la bolsa. */
function conTratamiento({ costo, labor }: Cargo, ciclos: Map<string, Ciclo>): Cargo {
  const cerrada = labor !== null && !ciclos.get(labor.cicloId)!.estaAbierto();
  return { labor, costo: cerrada ? { ...costo, tratamiento: 'a_variacion' } : costo };
}

/** Sin labores es trabajo común: entero a la bolsa. */
function repartir(tarjeta: contrato.CostoDeTarjeta, labores: LaborConCosto[]) {
  if (labores.length === 0) return [{ labor: null, importes: tarjeta }];
  const partes = partirEntreLabores(
    tarjeta,
    labores.map(({ jornales }) => jornales),
  );
  return labores.map((labor, i) => ({ labor, importes: partes[i]! }));
}

function filaDe(
  de: { operador: Operador; orden: contrato.OrdenDeCostoDePlanilla; tarjeta: contrato.CostoDeTarjeta },
  labor: LaborConCosto | null,
  importes: ImportesDePlanilla,
): CostoDePlanillaNuevo {
  const { operador, orden, tarjeta } = de;
  const { salarialCentavos, cargasCentavos, sinIgssCentavos, liberacionesCentavos } = importes;
  const fechaDelHecho = tarjeta.fechaDelTrabajo < orden.fecha ? tarjeta.fechaDelTrabajo : orden.fecha;
  return {
    empresaId: operador.empresaId,
    localidadId: labor?.localidadId ?? tarjeta.localidadId,
    cicloId: labor?.cicloId ?? null,
    laborId: labor?.id ?? null,
    laborDelDiaId: tarjeta.laborDelDiaId,
    planillaId: orden.planillaId,
    tipo: 'cargo',
    tratamiento: 'al_ciclo',
    fechaDelHecho,
    fecha: orden.fecha,
    salarialCentavos,
    cargasCentavos,
    sinIgssCentavos,
    liberacionesCentavos,
  };
}
