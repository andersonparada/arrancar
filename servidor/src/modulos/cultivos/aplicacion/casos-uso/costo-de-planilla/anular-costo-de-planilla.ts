import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { netoDe } from '../../../dominio/costo-de-planilla.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { CostoDePlanillaAnulado, CostoDePlanillaReclasificado } from '../../../dominio/eventos.js';
import type { CostoDePlanillaGuardado } from '../../puertos/costos-de-planilla.js';
import { costoDeLaPlanillaNoVisible } from '../../../dominio/errores-de-labores-del-dia.js';
import { exigirBolsaSinDeuda } from '../repartos/exigir-bolsa-sin-deuda.js';
import { siembrasTomadas, type DependenciasDelCostoDePlanilla } from './dependencias.js';
import { lineasDe } from './lineas-del-evento.js';

/**
 * Lo que se quita de cada siembra o bolsa, y nada más: el monto por labor, día o salario dejaría deducir lo que ganó una
 * persona a quien no ve montos de Planilla (§10.4).
 */
function totalesPorDestino(cargos: readonly CostoDePlanillaGuardado[]) {
  const totales = new Map<string, { localidadId: string; cicloId: string | null; centavos: number }>();
  for (const cargo of cargos) {
    const { localidadId, cicloId } = cargo;
    const llave = `${localidadId}:${cicloId}`;
    const total = totales.get(llave) ?? { localidadId, cicloId, centavos: 0 };
    totales.set(llave, { ...total, centavos: total.centavos + netoDe(cargo) });
  }
  return [...totales.values()].map(({ centavos, ...destino }) => ({ ...destino, neto: deCentavos(centavos) }));
}

/** Lo que la fila contraria hizo en la siembra frente a lo que hizo su cargo. */
interface Reversion {
  cargo: CostoDePlanillaGuardado;
  tratamiento: CostoDePlanillaGuardado['tratamiento'];
}

/**
 * La anulación en Contabilidad deshace el cargo tal como se asentó. Si la contraria no va a la misma cuenta (la siembra
 * se cerró o se reabrió después), la diferencia se reclasifica: positiva hacia «en proceso», negativa hacia variación.
 */
function reclasificacionDe({ cargo, tratamiento }: Reversion) {
  if (cargo.tratamiento === tratamiento) return [];
  const centavos = tratamiento === 'a_variacion' ? netoDe(cargo) : -netoDe(cargo);
  const importes = { salarialCentavos: centavos, cargasCentavos: 0, sinIgssCentavos: 0, liberacionesCentavos: 0 };
  return [{ costo: { ...cargo, ...importes, tratamiento: 'al_ciclo' as const } }];
}

export class AnularCostoDePlanilla {
  constructor(private readonly dependencias: DependenciasDelCostoDePlanilla) {}

  /**
   * Agrega la fila contraria de cada costo que la planilla cargó, en la siembra, en la variación o en la bolsa, y lo deja
   * en la auditoría. Con la siembra cerrada, la contraria va a variación y no cambia lo ya cosechado. Corre en la
   * transacción de la anulación.
   * @throws LaborDelDiaRechazada si no se ven todos los cargos de la planilla.
   * @throws BolsaSinSaldo si lo cargado a la bolsa ya se repartió.
   */
  async ejecutar(
    operador: Operador,
    { planillaId, fecha }: { planillaId: string; fecha: string },
  ): Promise<{ anuladas: number }> {
    const cargos = await this.cargosALaVista(planillaId);
    if (cargos.length === 0) return { anuladas: 0 };
    const ids = cargos.flatMap(({ cicloId }) => cicloId ?? []);
    const ciclos = await siembrasTomadas(this.dependencias.ciclos, ids);
    const revertidos: Reversion[] = [];
    for (const cargo of cargos) revertidos.push(await this.revertir(cargo, fecha, ciclos));
    await this.exigirBolsas(cargos);
    await this.auditar(planillaId, cargos);
    await this.publicar({ empresaId: operador.empresaId, planillaId, fecha }, revertidos, ciclos);
    return { anuladas: cargos.length };
  }

  private async auditar(planillaId: string, cargos: readonly CostoDePlanillaGuardado[]): Promise<void> {
    await this.dependencias.auditoria.registrar({
      recurso: 'cultivos.costos-de-planilla',
      registroId: planillaId,
      accion: 'anular',
      anterior: totalesPorDestino(cargos),
    });
  }

  private async publicar(
    datos: { empresaId: string; planillaId: string; fecha: string },
    revertidos: readonly Reversion[],
    ciclos: Map<string, Ciclo>,
  ): Promise<void> {
    const lineas = lineasDe(
      revertidos.map(({ cargo }) => ({ costo: cargo })),
      ciclos,
    );
    const cambios = lineasDe(revertidos.flatMap(reclasificacionDe), ciclos);
    const { empresaId, fecha } = datos;
    const reclasificacion = { empresaId, fecha, reclasificacionId: Identificador.nuevo().valor, lineas: cambios };
    await this.dependencias.publicadorDeEventos.publicar([
      ...(lineas.length > 0 ? [new CostoDePlanillaAnulado({ ...datos, lineas })] : []),
      ...(cambios.length > 0 ? [new CostoDePlanillaReclasificado(reclasificacion)] : []),
    ]);
  }

  /** Todos los cargos de la planilla; si el usuario no ve alguno, no se quita ninguno. */
  private async cargosALaVista(planillaId: string): Promise<CostoDePlanillaGuardado[]> {
    const { costos } = this.dependencias;
    const cargos = await costos.cargosVigentes(planillaId);
    if (cargos.length !== (await costos.contarCargosVigentes(planillaId))) throw costoDeLaPlanillaNoVisible();
    return cargos;
  }

  private async revertir(
    cargo: CostoDePlanillaGuardado,
    pedida: string,
    ciclos: Map<string, Ciclo>,
  ): Promise<Reversion> {
    const { id, ...original } = cargo;
    const fecha = pedida > original.fecha ? pedida : original.fecha;
    const tratamiento = await this.tratamientoDeLaContraria(cargo, ciclos);
    await this.dependencias.costos.agregar({ ...original, tipo: 'reversa', fecha, tratamiento });
    const montoCentavos = -netoDe(original);
    const { cicloId, laborId, empresaId, localidadId } = original;
    if (cicloId === null || laborId === null || montoCentavos === 0 || tratamiento === 'a_variacion') {
      return { cargo, tratamiento };
    }
    const { rubroId, parcelaId } = await this.dependencias.costos.labor(laborId);
    const fila = { empresaId, cicloId, localidadId, fecha, rubroId, parcelaId, montoCentavos };
    await this.dependencias.auxiliar.agregar({ ...fila, origen: 'planilla', origenId: id, esReversa: true });
    return { cargo, tratamiento };
  }

  /** Sale del auxiliar solo lo que está en él y en una siembra todavía abierta. */
  private async tratamientoDeLaContraria(
    { id, cicloId }: CostoDePlanillaGuardado,
    ciclos: Map<string, Ciclo>,
  ): Promise<CostoDePlanillaGuardado['tratamiento']> {
    if (cicloId === null) return 'al_ciclo';
    const sale = ciclos.get(cicloId)!.estaAbierto() && (await this.dependencias.costos.estaEnElAuxiliar(id));
    return sale ? 'al_ciclo' : 'a_variacion';
  }

  private async exigirBolsas(cargos: readonly CostoDePlanillaGuardado[]): Promise<void> {
    const comunes = new Map(cargos.filter((c) => c.cicloId === null).map((c) => [c.localidadId, c.fecha]));
    for (const [localidadId, fecha] of [...comunes].sort()) {
      await exigirBolsaSinDeuda(this.dependencias.bolsa, { localidadId, fecha });
    }
  }
}
