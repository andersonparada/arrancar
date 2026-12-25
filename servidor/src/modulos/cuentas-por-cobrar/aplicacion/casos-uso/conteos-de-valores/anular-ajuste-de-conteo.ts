import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AjusteDeConteo } from '../../../dominio/conteos/ajuste-de-conteo.js';
import {
  AjusteDeConteoInvalido,
  AjusteYaAnulado,
  DineroDelAjusteYaSalio,
  MesDeAnulacionDelAjusteCerrado,
} from '../../../dominio/conteos/errores-de-conteos.js';
import { AjusteDeConteoAnulado } from '../../../dominio/conteos/eventos-de-ajustes.js';
import {
  RECURSO_DE_AJUSTES_DE_CONTEO,
  type DependenciasDeConteos,
} from '../../apoyo/conteos/dependencias-de-conteos.js';
import {
  ajusteDeConteoDto,
  datosDeAjusteDeConteoDto,
  type AjusteDeConteoDto,
} from '../../dto/conteo-de-valores.dto.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

export interface PeticionDeAnulacionDeAjusteDeConteo {
  id: string;
  motivo: string;
}

/**
 * Anula un ajuste con fecha de hoy. No se borra; queda con su motivo y en la auditoría, y publica su anulación. Uno que
 * subió el dinero guardado no se anula si ese dinero ya salió.
 */
export class AnularAjusteDeConteo extends CasoDeUsoConFuncion<PeticionDeAnulacionDeAjusteDeConteo, AjusteDeConteoDto> {
  readonly requisito = bajandoElDinero(segunLaOperacion('Anular un ajuste no pide ninguna función'));

  constructor(private readonly dependencias: DependenciasDeConteos) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado, AjusteYaAnulado, MesDeAnulacionDelAjusteCerrado, DineroDelAjusteYaSalio */
  protected async correr(operador: Operador, pedido: PeticionDeAnulacionDeAjusteDeConteo): Promise<AjusteDeConteoDto> {
    const motivo = pedido.motivo.trim();
    if (motivo === '') throw new AjusteDeConteoInvalido('motivo', 'Escriba el motivo de la anulación.');
    const ajuste = await this.dependencias.ajustes.bloquear(pedido.id);
    if (!ajuste) throw new RecursoNoEncontrado('El ajuste');
    if (ajuste.estado === 'anulado') throw new AjusteYaAnulado();
    await this.anular(operador, ajuste, motivo);
    return this.leer(ajuste);
  }

  private async fechaDeAnulacion(operador: Operador, { tipo, montoCentavos }: AjusteDeConteo): Promise<string> {
    const { reloj, periodos, dinero } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    if (!(await periodos.estadoDe(operador, hoy)).abierta) throw new MesDeAnulacionDelAjusteCerrado();
    if (tipo !== 'faltante' && montoCentavos > (await dinero.menorSaldo(hoy, hoy))) throw new DineroDelAjusteYaSalio();
    return hoy;
  }

  private async anular(operador: Operador, ajuste: AjusteDeConteo, motivo: string): Promise<void> {
    const { ajustes, auditoria, publicadorEventos } = this.dependencias;
    const fecha = await this.fechaDeAnulacion(operador, ajuste);
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_AJUSTES_DE_CONTEO, registroId: ajuste.id, accion: 'anular', motivo },
      anterior: datosDeAjusteDeConteoDto(ajuste),
    });
    await ajustes.marcarAnulado(ajuste.id, { fecha, anuladoPor: operador.usuarioId, motivo });
    await publicadorEventos.publicar([new AjusteDeConteoAnulado(operador.empresaId, ajuste, fecha)]);
  }

  private async leer({ id, conteoId }: AjusteDeConteo): Promise<AjusteDeConteoDto> {
    const { ajustes, conteos } = this.dependencias;
    const fila = (await ajustes.deLosConteos([conteoId])).find(({ ajuste }) => ajuste.id === id)!;
    return ajusteDeConteoDto(fila, (await conteos.buscar(conteoId))!.conteo);
  }
}
