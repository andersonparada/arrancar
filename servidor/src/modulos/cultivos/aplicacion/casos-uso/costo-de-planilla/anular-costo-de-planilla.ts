import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { netoDe } from '../../../dominio/costo-de-planilla.js';
import { CostoDePlanillaAnulado } from '../../../dominio/eventos.js';
import type { CostoDePlanillaGuardado } from '../../puertos/costos-de-planilla.js';
import { costoDeLaPlanillaNoVisible } from '../../../dominio/errores-de-labores-del-dia.js';
import { exigirBolsaSinDeuda } from '../repartos/exigir-bolsa-sin-deuda.js';
import { siembrasAbiertas, type DependenciasDelCostoDePlanilla } from './dependencias.js';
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

export class AnularCostoDePlanilla {
  constructor(private readonly dependencias: DependenciasDelCostoDePlanilla) {}

  /**
   * Agrega la fila contraria de cada costo que la planilla cargó, en la siembra o en la bolsa, y lo deja en la
   * auditoría. Corre en la transacción de la anulación.
   * @throws LaborDelDiaRechazada si una siembra ya está cerrada o no se ven todos los cargos de la planilla.
   * @throws BolsaSinSaldo si lo cargado a la bolsa ya se repartió.
   */
  async ejecutar(
    operador: Operador,
    { planillaId, fecha }: { planillaId: string; fecha: string },
  ): Promise<{ anuladas: number }> {
    const cargos = await this.cargosALaVista(planillaId);
    if (cargos.length === 0) return { anuladas: 0 };
    const ids = cargos.flatMap(({ cicloId }) => cicloId ?? []);
    const ciclos = await siembrasAbiertas(this.dependencias.ciclos, ids, 'anular');
    for (const cargo of cargos) await this.revertir(cargo, fecha);
    await this.exigirBolsas(cargos);
    await this.dependencias.auditoria.registrar({
      recurso: 'cultivos.costos-de-planilla',
      registroId: planillaId,
      accion: 'anular',
      anterior: totalesPorDestino(cargos),
    });
    const lineas = lineasDe(
      cargos.map((costo) => ({ costo })),
      ciclos,
    );
    const datos = { empresaId: operador.empresaId, planillaId, fecha, lineas };
    if (lineas.length > 0) await this.dependencias.publicadorDeEventos.publicar([new CostoDePlanillaAnulado(datos)]);
    return { anuladas: cargos.length };
  }

  /** Todos los cargos de la planilla; si el usuario no ve alguno, no se quita ninguno. */
  private async cargosALaVista(planillaId: string): Promise<CostoDePlanillaGuardado[]> {
    const { costos } = this.dependencias;
    const cargos = await costos.cargosVigentes(planillaId);
    if (cargos.length !== (await costos.contarCargosVigentes(planillaId))) throw costoDeLaPlanillaNoVisible();
    return cargos;
  }

  private async revertir(cargo: CostoDePlanillaGuardado, pedida: string): Promise<void> {
    const { id, ...original } = cargo;
    const fecha = pedida > original.fecha ? pedida : original.fecha;
    await this.dependencias.costos.agregar({ ...original, tipo: 'reversa', fecha });
    const montoCentavos = -netoDe(original);
    const { cicloId, laborId, empresaId, localidadId } = original;
    if (cicloId === null || laborId === null || montoCentavos === 0) return;
    const { rubroId, parcelaId } = await this.dependencias.costos.labor(laborId);
    const fila = { empresaId, cicloId, localidadId, fecha, rubroId, parcelaId, montoCentavos };
    await this.dependencias.auxiliar.agregar({ ...fila, origen: 'planilla', origenId: id, esReversa: true });
  }

  private async exigirBolsas(cargos: readonly CostoDePlanillaGuardado[]): Promise<void> {
    const comunes = new Map(cargos.filter((c) => c.cicloId === null).map((c) => [c.localidadId, c.fecha]));
    for (const [localidadId, fecha] of [...comunes].sort()) {
      await exigirBolsaSinDeuda(this.dependencias.bolsa, { localidadId, fecha });
    }
  }
}
