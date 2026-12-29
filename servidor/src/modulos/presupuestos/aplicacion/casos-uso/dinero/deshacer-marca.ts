import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { DependenciasDeMarcas } from './marcar-previsto.js';

export class DeshacerMarca {
  constructor(private readonly dependencias: Omit<DependenciasDeMarcas, 'lector'>) {}

  /**
   * Lo marcado vuelve a esperarse. La marca no se borra.
   * @throws RecursoNoEncontrado si no existe, es de otra empresa o ya se deshizo.
   */
  ejecutar(operador: Operador, id: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await repositorio.tomarTurno(operador.empresaId);
      const marca = await repositorio.seguimientoVigente(id);
      if (!marca) throw new RecursoNoEncontrado('La marca');
      await repositorio.deshacerSeguimiento(id);
      const { centavos, id: _, ...datos } = marca;
      await auditoria.registrar({
        recurso: 'presupuestos.dinero',
        registroId: id,
        accion: 'eliminar',
        anterior: { ...datos, monto: deCentavos(centavos) },
      });
    });
  }
}
