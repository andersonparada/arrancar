import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { PresupuestoInvalido } from '../../../dominio/errores-de-presupuestos.js';
import { esPrimerDiaDeMes } from '../../../dominio/meses.js';
import type { ImpuestoAnotado, LlaveDeImpuesto, RepositorioDeDinero } from '../../puertos/repositorio-de-dinero.js';

export interface DependenciasDeImpuestos {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  repositorio: RepositorioDeDinero;
}

export interface SolicitudDeImpuesto extends LlaveDeImpuesto {
  monto: string;
  motivo?: string | null | undefined;
}

const comoEstaba = ({ id: _, centavos, ...datos }: ImpuestoAnotado) => ({ ...datos, monto: deCentavos(centavos) });

export class AjustarImpuesto {
  constructor(private readonly dependencias: DependenciasDeImpuestos) {}

  /**
   * Pone, para el mes en que se paga, el impuesto que dice la persona en lugar del calculado.
   * @throws PresupuestoInvalido si el mes no es un primer día.
   */
  ejecutar(operador: Operador, { mes, clase, monto, motivo }: SolicitudDeImpuesto): Promise<void> {
    if (!esPrimerDiaDeMes(mes)) throw new PresupuestoInvalido('El mes debe ser el primer día de un mes.');
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await repositorio.tomarTurno(operador.empresaId);
      const antes = await repositorio.impuestoAnotado({ mes, clase });
      const id = await repositorio.anotarImpuesto(
        { mes, clase },
        { centavos: aCentavos(monto), motivo: motivo ?? null },
      );
      await auditoria.registrar({
        recurso: 'presupuestos.dinero',
        registroId: id,
        accion: 'corregir',
        anterior: antes ? comoEstaba(antes) : { mes, clase, monto: null },
        motivo,
      });
    });
  }
}

export class VolverAlCalculado {
  constructor(private readonly dependencias: DependenciasDeImpuestos) {}

  /** Quita lo anotado de ese mes; si no había nada, no hace nada. */
  ejecutar(operador: Operador, llave: LlaveDeImpuesto): Promise<void> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await repositorio.tomarTurno(operador.empresaId);
      const antes = await repositorio.impuestoAnotado(llave);
      if (!antes) return;
      await repositorio.quitarImpuesto(antes.id);
      await auditoria.registrar({
        recurso: 'presupuestos.dinero',
        registroId: antes.id,
        accion: 'eliminar',
        anterior: comoEstaba(antes),
      });
    });
  }
}
