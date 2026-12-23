import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { ActivoConMovimientos } from '../../../dominio/errores-de-activo.js';
import { SaldoInicialConCostosAnulados } from '../../../dominio/errores-de-saldo-inicial.js';
import { exigirSinOrigenAjeno } from '../../../dominio/origen-de-activo.js';
import { activoExistente } from '../activos/dependencias-de-activos.js';
import { exigirCargaAbierta, type DependenciasDeSaldosIniciales } from './dependencias-de-saldos-iniciales.js';

export class EliminarSaldoInicial {
  constructor(private readonly dependencias: DependenciasDeSaldosIniciales) {}

  /**
   * Elimina el activo de saldo inicial con su costo, su saldo y sus tramos (la carga debe estar abierta y sin cierres).
   * Queda en la auditoría con el saldo como estaba y sus costos, que se borran con él.
   * @throws RecursoNoEncontrado si no existe o no viene de un saldo inicial.
   * @throws CargaInicialCerrada o SaldosConCierres si ya no se puede eliminar.
   * @throws ActivoDeOtroModulo si el activo lo creó otro módulo.
   * @throws ActivoConMovimientos si tiene componentes o movimientos (traslados, costos de líneas, cuotas).
   * @throws SaldoInicialConCostosAnulados si un costo suyo se anuló en un día distinto del que empezó a contar en el auxiliar.
   */
  ejecutar(operador: Operador, activoId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, consultasDeCostos, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirCargaAbierta(this.dependencias, operador);
      const activo = await activoExistente(repositorio, activoId);
      exigirSinOrigenAjeno(activo);
      if (activo.instantanea().origen !== 'saldo_inicial') throw new RecursoNoEncontrado('El saldo inicial');
      const conComponentes = await repositorio.tieneComponentes(activo.id);
      if (conComponentes || (await repositorio.tieneMovimientos(activo.id))) throw new ActivoConMovimientos();
      if (await repositorio.tieneCostosAnuladosOtroDia(activo.id)) throw new SaldoInicialConCostosAnulados();
      const anterior = {
        ...(await consultas.obtener(activoId)),
        costos: (await consultasDeCostos.deActivo(activoId)).costos,
      };
      await repositorio.eliminar(activo);
      await auditoria.registrar({
        recurso: 'activos-fijos.saldos-iniciales',
        registroId: activoId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
