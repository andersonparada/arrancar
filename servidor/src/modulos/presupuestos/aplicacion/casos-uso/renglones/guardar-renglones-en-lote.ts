import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { exigirCupoDeRenglones, type Presupuesto } from '../../../dominio/presupuesto.js';
import { Renglon } from '../../../dominio/renglon.js';
import type { PresupuestoConRenglonesDto, SolicitudDeLote, SolicitudDeRenglon } from '../../dto/presupuesto.dto.js';
import { presupuestoExistente } from '../presupuestos/dependencias-de-presupuestos.js';
import {
  exigirRubroActivo,
  renglonDe,
  renglonLeido,
  type DependenciasDeRenglones,
} from './dependencias-de-renglones.js';

interface Solicitud {
  presupuestoId: string;
  solicitud: SolicitudDeLote;
}

export class GuardarRenglonesEnLote {
  constructor(private readonly dependencias: DependenciasDeRenglones) {}

  /**
   * Quita y agrega varios renglones de un borrador en una sola transacción: lo que se escribe «cada mes» entra entero
   * o no entra. Lo quitado queda en la auditoría.
   * @throws PresupuestoNoEditable, PresupuestoInvalido o RecursoNoEncontrado.
   */
  ejecutar(operador: Operador, { presupuestoId, solicitud }: Solicitud): Promise<PresupuestoConRenglonesDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const presupuesto = await presupuestoExistente(repositorio, presupuestoId);
      presupuesto.exigirBorrador();
      for (const renglonId of new Set(solicitud.quitar)) await this.quitar(presupuestoId, renglonId);
      await this.agregar(operador, presupuesto, solicitud.agregar);
      return consultas.obtener(presupuestoId);
    });
  }

  private async quitar(presupuestoId: string, renglonId: string): Promise<void> {
    const { renglones, auditoria } = this.dependencias;
    const renglon = await renglonDe(this.dependencias, { presupuestoId, renglonId });
    const anterior = await renglonLeido(this.dependencias, presupuestoId, renglonId);
    await renglones.eliminar(renglon);
    await auditoria.registrar({
      recurso: 'presupuestos.presupuestos',
      registroId: presupuestoId,
      accion: 'eliminar',
      anterior,
    });
  }

  private async agregar(operador: Operador, presupuesto: Presupuesto, datos: SolicitudDeRenglon[]): Promise<void> {
    if (datos.length === 0) return;
    const { renglones, rubros } = this.dependencias;
    const contexto = {
      empresaId: Identificador.desde<'Empresa'>(operador.empresaId),
      presupuestoId: presupuesto.id.valor,
    };
    const nuevos = datos.map((renglon) => Renglon.crear(contexto, renglon));
    datos.forEach((renglon) => presupuesto.exigirMes(renglon.mes));
    for (const rubroId of new Set(datos.map((renglon) => renglon.rubroId))) await exigirRubroActivo(rubros, rubroId);
    exigirCupoDeRenglones(await renglones.contar(presupuesto.id.valor), nuevos.length);
    await renglones.agregar(nuevos);
  }
}
