import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { exigirCupoDeRenglones } from '../../../dominio/presupuesto.js';
import { Renglon } from '../../../dominio/renglon.js';
import type { RenglonDto, SolicitudDeRenglon } from '../../dto/presupuesto.dto.js';
import { presupuestoExistente } from '../presupuestos/dependencias-de-presupuestos.js';
import { exigirRubroActivo, renglonLeido, type DependenciasDeRenglones } from './dependencias-de-renglones.js';

interface Solicitud {
  presupuestoId: string;
  solicitud: SolicitudDeRenglon;
}

export class AgregarRenglon {
  constructor(private readonly dependencias: DependenciasDeRenglones) {}

  /** @throws PresupuestoNoEditable, PresupuestoInvalido o RecursoNoEncontrado. */
  ejecutar(operador: Operador, { presupuestoId, solicitud }: Solicitud): Promise<RenglonDto> {
    const { unidadDeTrabajo, repositorio, renglones, rubros } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const presupuesto = await presupuestoExistente(repositorio, presupuestoId);
      presupuesto.exigirBorrador();
      const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
      const renglon = Renglon.crear({ empresaId, presupuestoId }, solicitud);
      presupuesto.exigirMes(solicitud.mes);
      await exigirRubroActivo(rubros, solicitud.rubroId);
      exigirCupoDeRenglones(await renglones.contar(presupuestoId));
      await renglones.agregar([renglon]);
      return renglonLeido(this.dependencias, presupuestoId, renglon.id.valor);
    });
  }
}
