import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { PresupuestoInvalido } from '../../../dominio/errores-de-presupuestos.js';
import type { FuenteDelReal, Presupuesto } from '../../../dominio/presupuesto.js';
import type { PresupuestoConRenglonesDto } from '../../dto/presupuesto.dto.js';
import {
  exigirMesesLibres,
  presupuestoExistente,
  type DependenciasDePresupuestos,
} from './dependencias-de-presupuestos.js';

export interface DependenciasDeAprobacion extends DependenciasDePresupuestos {
  modulosActivos: ModulosActivosDeLaCuenta;
  /** El momento de la aprobación. */
  ahora: () => Date;
}

interface Solicitud {
  presupuestoId: string;
  /** Sin decirlo, queda como principal si ningún otro cubre sus meses. */
  esPrincipal?: boolean;
}

function fuenteSegun(activos: ReadonlySet<string>): FuenteDelReal {
  if (activos.has('contabilidad')) return 'contabilidad';
  return activos.has('libro-de-compras') ? 'libro_de_compras' : 'ninguna';
}

export class AprobarPresupuesto {
  constructor(private readonly dependencias: DependenciasDeAprobacion) {}

  /**
   * @throws PresupuestoNoEditable si ya se aprobó.
   * @throws PresupuestoInvalido si no tiene renglones.
   */
  ejecutar(operador: Operador, { presupuestoId, esPrincipal }: Solicitud): Promise<PresupuestoConRenglonesDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const presupuesto = await presupuestoExistente(repositorio, presupuestoId);
      presupuesto.exigirBorrador();
      const anterior = await consultas.obtener(presupuestoId);
      if (anterior.renglones.length === 0) throw new PresupuestoInvalido('Agregue al menos un renglón para aprobarlo.');
      await this.aprobar(operador, presupuesto, esPrincipal);
      await auditoria.registrar({
        recurso: 'presupuestos.presupuestos',
        registroId: presupuestoId,
        accion: 'autorizar',
        anterior,
      });
      return consultas.obtener(presupuestoId);
    });
  }

  private async aprobar(operador: Operador, presupuesto: Presupuesto, pedido: boolean | undefined): Promise<void> {
    const { repositorio, modulosActivos, ahora } = this.dependencias;
    if (pedido) await exigirMesesLibres(repositorio, presupuesto);
    presupuesto.aprobar({
      usuarioId: operador.usuarioId,
      en: ahora(),
      fuente: fuenteSegun(await modulosActivos.activosPara(operador.cuentaId)),
      esPrincipal: pedido ?? !(await repositorio.otroPrincipalEnSusMeses(presupuesto)),
    });
    await repositorio.guardar(presupuesto);
  }
}
