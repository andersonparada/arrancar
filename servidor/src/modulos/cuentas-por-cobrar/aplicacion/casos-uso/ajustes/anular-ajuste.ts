import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import { AjusteNoVigente } from '../../../dominio/errores-de-saldos.js';
import { anularElAjuste } from '../../apoyo/ajustes/anular-el-ajuste.js';
import type { DependenciasDeAjustes } from '../../apoyo/ajustes/dependencias-de-ajustes.js';
import { exigirDesdeElInicio } from '../../apoyo/fecha-desde-el-inicio.js';
import { soltarCargo } from '../../apoyo/saldo-a-favor/soltar-cargo.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

/** Anula un ajuste: el cargo vuelve a deberlo. Queda anulado con su motivo y en la auditoría; nunca se borra. */
export class AnularAjuste extends CasoDeUsoConFuncion<{ id: string; motivo: string }, void> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeAjustes) {
    super(dependencias.guardia);
  }

  /** @throws MotivoInvalido, RecursoNoEncontrado, AjusteNoVigente, FechaAnteriorAlInicio */
  protected async correr(operador: Operador, pedido: { id: string; motivo: string }): Promise<void> {
    const motivo = motivoValido(pedido.motivo);
    const { ajustes, documentos, publicadorEventos, reloj } = this.dependencias;
    const previo = await ajustes.buscar(pedido.id);
    if (!previo) throw new RecursoNoEncontrado('El ajuste');
    await documentos.buscarPorId(previo.documentoId, true);
    const ajuste = await ajustes.bloquear(pedido.id);
    if (ajuste?.estado !== 'vigente') throw new AjusteNoVigente();
    const fecha = await reloj.hoy(operador);
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, { fecha, reabreSaldo: true });
    const evento = await anularElAjuste(this.dependencias, operador, { ajuste, motivo, fecha });
    await soltarCargo(this.dependencias, operador, ajuste.documentoId);
    await publicadorEventos.publicar([evento]);
  }
}
