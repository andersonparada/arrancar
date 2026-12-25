import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { netoDe } from '../../../dominio/costo-de-planilla.js';
import { CostoDePlanillaAnulado } from '../../../dominio/eventos.js';
import type { CostoDePlanillaGuardado } from '../../puertos/costos-de-planilla.js';
import { exigirBolsaSinDeuda } from '../repartos/exigir-bolsa-sin-deuda.js';
import { siembrasAbiertas, type DependenciasDelCostoDePlanilla } from './dependencias.js';
import { lineasDe } from './lineas-del-evento.js';

export class AnularCostoDePlanilla {
  constructor(private readonly dependencias: DependenciasDelCostoDePlanilla) {}

  /**
   * Agrega la fila contraria de cada costo que la planilla cargó, en la siembra o en la bolsa, y lo deja en la
   * auditoría. Corre en la transacción de la anulación.
   * @throws LaborDelDiaRechazada si una siembra ya está cerrada.
   * @throws BolsaSinSaldo si lo cargado a la bolsa ya se repartió.
   */
  async ejecutar(
    operador: Operador,
    { planillaId, fecha }: { planillaId: string; fecha: string },
  ): Promise<{ anuladas: number }> {
    const { costos } = this.dependencias;
    const cargos = await costos.cargosVigentes(planillaId);
    if (cargos.length === 0) return { anuladas: 0 };
    const ids = cargos.flatMap(({ cicloId }) => cicloId ?? []);
    const ciclos = await siembrasAbiertas(this.dependencias.ciclos, ids, 'anular');
    for (const cargo of cargos) await this.revertir(cargo, fecha);
    await this.exigirBolsas(cargos);
    await this.dependencias.auditoria.registrar({
      recurso: 'cultivos.costos-de-planilla',
      registroId: planillaId,
      accion: 'anular',
      anterior: cargos.map((cargo) => ({ ...cargo, neto: deCentavos(netoDe(cargo)) })),
    });
    const lineas = lineasDe(
      cargos.map((costo) => ({ costo })),
      ciclos,
    );
    const datos = { empresaId: operador.empresaId, planillaId, fecha, lineas };
    if (lineas.length > 0) await this.dependencias.publicadorDeEventos.publicar([new CostoDePlanillaAnulado(datos)]);
    return { anuladas: cargos.length };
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
