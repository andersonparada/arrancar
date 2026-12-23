import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ActivoConCostosAnulados, ActivoConMovimientos } from '../../../dominio/errores-de-activo.js';
import { ActivoDeSaldoInicial } from '../../../dominio/errores-de-saldo-inicial.js';
import { activoExistente, type DependenciasDeActivos } from './dependencias-de-activos.js';
import { exigirSinOrigenAjeno } from '../../../dominio/origen-de-activo.js';

export class EliminarActivo {
  constructor(private readonly dependencias: DependenciasDeActivos) {}

  /**
   * Queda en la auditoría con cómo estaba (ficha con su historial de ubicación y sus costos). Sus costos se borran con él.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws ActivoDeSaldoInicial si viene de un saldo inicial (se elimina en Saldos iniciales).
   * @throws ActivoConMovimientos si tiene traslados, componentes, costos vigentes (de líneas del libro, manuales o de salidas de Inventarios: ya están asentados en Contabilidad y el kardex los sigue mostrando; se anulan primero), cuotas, mejoras o bajas.
   * @throws ActivoConCostosAnulados si un costo suyo se anuló en un día distinto del que empezó a contar en el auxiliar.
   */
  ejecutar(operador: Operador, activoId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, consultasDeCostos, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const activo = await activoExistente(repositorio, activoId);
      exigirSinOrigenAjeno(activo);
      if (activo.instantanea().origen === 'saldo_inicial') throw new ActivoDeSaldoInicial();
      const conComponentes = await repositorio.tieneComponentes(activo.id);
      if (conComponentes || (await repositorio.tieneMovimientos(activo.id))) throw new ActivoConMovimientos();
      if (await repositorio.tieneCostosAnuladosOtroDia(activo.id)) throw new ActivoConCostosAnulados();
      const anterior = {
        ...(await consultas.obtener(activoId)),
        costos: (await consultasDeCostos.deActivo(activoId)).costos,
      };
      await repositorio.eliminar(activo);
      await auditoria.registrar({
        recurso: 'activos-fijos.activos',
        registroId: activoId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
