import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { CargoDeDepreciacion } from '../../../dominio/cargo-de-depreciacion.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { CargoDto, VistaDeCargos } from '../../dto/cargo-de-depreciacion.dto.js';
import type { AnuladorDeCargos } from '../../puertos/reapertura-de-activos-fijos.js';
import { exigirCostos } from '../asignaciones/dependencias-de-asignaciones.js';
import { cicloAbiertoParaLabores } from '../labores/dependencias-de-labores.js';
import { exigirBolsaSinDeuda } from '../repartos/exigir-bolsa-sin-deuda.js';
import { datosDeEventoDeCargo, publicarAnulacionDeCargo, type DependenciasDeCargos } from './dependencias-de-cargos.js';

export class AnularCargoDeDepreciacion implements AnuladorDeCargos {
  constructor(private readonly dependencias: DependenciasDeCargos) {}

  /**
   * Anula el cargo: agrega al auxiliar la fila contraria (no borra nada), anuncia la anulación y deja en la auditoría el
   * cargo como estaba. La fecha de la anulación es hoy, o la del cargo si fuera posterior. Un cargo a la bolsa que ya se
   * repartió no se anula sin anular primero el reparto.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws RecursoNoEncontrado si el cargo no existe o el operador no lo ve.
   * @throws CargoYaAnulado si ya estaba anulado.
   * @throws LaborDeCicloCerrado si su ciclo está cerrado o anulado.
   * @throws BolsaSinSaldo si lo cargado a la bolsa ya se repartió.
   * @throws CargoInvalido si falta el motivo.
   */
  ejecutar(operador: Operador, entrada: { cargoId: string; motivo: string; vista: VistaDeCargos }): Promise<CargoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      await this.anular(operador, entrada);
      return consultas.obtener(entrada.cargoId);
    });
  }

  /**
   * Anula el cargo dentro de la transacción en curso, sin pedir `costos.ver`: lo usa la reapertura de un mes de Activos
   * fijos (CU-6f), cuyo permiso se revisa antes. Hace lo mismo que `ejecutar`: fila contraria, auditoría y evento. Con
   * `porReapertura` la anulación lleva la fecha del cargo y no la de hoy: la depreciación del mes reabierto desaparece en
   * ese mes (dictamen del 2026-12-21).
   */
  async anular(
    operador: Operador,
    entrada: { cargoId: string; motivo: string; porReapertura?: boolean },
  ): Promise<void> {
    const { repositorio, consultas, reloj, auditoria } = this.dependencias;
    const cargo = await repositorio.buscarBloqueando(Identificador.desde(entrada.cargoId));
    if (!cargo) throw new RecursoNoEncontrado('El cargo por depreciación');
    const anterior = await consultas.obtener(entrada.cargoId);
    const hoy = await reloj.hoy(operador);
    const fecha = entrada.porReapertura || hoy <= anterior.fecha ? anterior.fecha : hoy;
    cargo.anular({ fecha, motivo: entrada.motivo });
    const ciclo = await this.cicloAbierto(cargo);
    await repositorio.guardarAnulacion(cargo);
    await this.revertir(operador, { ciclo, cargo });
    await auditoria.registrar({
      recurso: 'cultivos.cargos-por-depreciacion',
      registroId: entrada.cargoId,
      accion: 'anular',
      anterior,
      motivo: entrada.motivo.trim(),
    });
  }

  async visibles(cargoIds: string[]): Promise<Set<string>> {
    const visibles = new Set<string>();
    for (const cargoId of cargoIds) {
      if (await this.dependencias.repositorio.buscarBloqueando(Identificador.desde(cargoId))) visibles.add(cargoId);
    }
    return visibles;
  }

  private cicloAbierto(cargo: CargoDeDepreciacion): Promise<Ciclo | null> {
    const { cicloId } = cargo.instantanea();
    return cicloId === null ? Promise.resolve(null) : cicloAbiertoParaLabores(this.dependencias.ciclos, cicloId);
  }

  /** La fila contraria del auxiliar (si había ciclo) y el aviso a los demás módulos. */
  private async revertir(operador: Operador, entrada: { ciclo: Ciclo | null; cargo: CargoDeDepreciacion }) {
    const { ciclo, cargo } = entrada;
    const { localidadId, activoFijoId, fecha: fechaDelCargo, anulacion } = cargo.instantanea();
    if (cargo.aBolsa) await exigirBolsaSinDeuda(this.dependencias.bolsa, { localidadId, fecha: fechaDelCargo });
    const fecha = anulacion?.fecha as string;
    await this.contrariaEnElAuxiliar({ cargo, fecha });
    const activo = (await this.dependencias.activos.datosDe([activoFijoId])).get(activoFijoId);
    const claseDeActivoId = activo?.claseId ?? '';
    const datos = datosDeEventoDeCargo({ empresaId: operador.empresaId, ciclo, cargo, claseDeActivoId });
    await publicarAnulacionDeCargo(this.dependencias, { ...datos, fecha });
  }

  private async contrariaEnElAuxiliar({ cargo, fecha }: { cargo: CargoDeDepreciacion; fecha: string }) {
    const { id, empresaId, cicloId, localidadId, rubroId, montoCentavos } = cargo.instantanea();
    if (cicloId === null) return;
    await this.dependencias.auxiliar.agregar({
      empresaId: empresaId.valor,
      cicloId,
      localidadId,
      fecha,
      rubroId,
      parcelaId: null,
      origen: 'depreciacion',
      origenId: id.valor,
      montoCentavos: -montoCentavos,
      esReversa: true,
    });
  }
}
