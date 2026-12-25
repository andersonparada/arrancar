import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AjusteDeConteo } from '../../../dominio/conteos/ajuste-de-conteo.js';
import { AjusteDeConteoInvalido } from '../../../dominio/conteos/errores-de-conteos.js';
import { AjusteDeConteoRegistrado } from '../../../dominio/conteos/eventos-de-ajustes.js';
import type { ParteDelAjuste } from '../../../dominio/conteos/reglas-de-ajuste.js';
import type { DestinoDelFaltante, TipoDeAjusteDeConteo } from '../../../dominio/conteos/tipos-de-ajuste.js';
import {
  RECURSO_DE_AJUSTES_DE_CONTEO,
  type DependenciasDeConteos,
} from '../../apoyo/conteos/dependencias-de-conteos.js';
import { revisarElAjuste } from '../../apoyo/conteos/revisar-el-ajuste.js';
import {
  conteoConCifrasDto,
  datosDeAjusteDeConteoDto,
  type ConteoDeValoresDto,
} from '../../dto/conteo-de-valores.dto.js';
import type { FilaDeConteo } from '../../puertos/puertos-de-conteos.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

export interface PeticionDeAjusteDeConteo {
  conteoId: string;
  tipo: TipoDeAjusteDeConteo;
  motivo: string;
  destinoDelFaltante?: DestinoDelFaltante | undefined;
  /** Con dos decimales. */
  delDueno?: string | undefined;
}

/**
 * Explica la diferencia del último conteo (CXC-DG-C): faltante, sobrante, saldo inicial o dinero del dueño. El monto es
 * la diferencia exacta, que calcula el servidor. Con el candado del dinero; deja el rastro y publica cada fila.
 */
export class RegistrarAjusteDeConteo extends CasoDeUsoConFuncion<PeticionDeAjusteDeConteo, ConteoDeValoresDto> {
  readonly requisito = bajandoElDinero(segunLaOperacion('El dinero sin caja existe sin ninguna función'));

  constructor(private readonly dependencias: DependenciasDeConteos) {
    super(dependencias.guardia);
  }

  /**
   * @throws RecursoNoEncontrado, AjusteDeConteoInvalido, ConteoNoEsElUltimo, ConteoYaAjustado, MesDelConteoCerrado,
   * MovimientosDespuesDelConteo, QuienContoNoAjusta, AutoaprobacionBloqueada, ConteoSinDiferencia,
   * SobranteConEsperadoNegativo, SaldoInicialNoDisponible
   */
  protected async correr(operador: Operador, pedido: PeticionDeAjusteDeConteo): Promise<ConteoDeValoresDto> {
    const motivo = pedido.motivo.trim();
    if (motivo === '') throw new AjusteDeConteoInvalido('motivo', 'Escriba el motivo del ajuste.');
    const fila = await this.dependencias.conteos.buscar(pedido.conteoId);
    if (!fila) throw new RecursoNoEncontrado('El conteo');
    const delDuenoCentavos = pedido.delDueno === undefined ? undefined : aCentavos(pedido.delDueno);
    const partes = await revisarElAjuste(this.dependencias, operador, {
      conteo: fila.conteo,
      explicacion: { tipo: pedido.tipo, destinoDelFaltante: pedido.destinoDelFaltante, delDuenoCentavos },
    });
    await this.guardar(operador, { fila, partes, motivo });
    const ajustes = await this.dependencias.ajustes.deLosConteos([fila.conteo.id]);
    return conteoConCifrasDto(fila, ajustes);
  }

  private async guardar(
    operador: Operador,
    { fila, partes, motivo }: { fila: FilaDeConteo; partes: ParteDelAjuste[]; motivo: string },
  ): Promise<void> {
    const { ajustes, auditoria, publicadorEventos } = this.dependencias;
    const { id: conteoId, fecha } = fila.conteo;
    const nuevos: AjusteDeConteo[] = partes.map((parte) => ({
      ...{ id: crypto.randomUUID(), conteoId, fecha, motivo, estado: 'vigente' as const },
      ...parte,
    }));
    await ajustes.agregar(nuevos);
    for (const ajuste of nuevos) {
      const anterior = datosDeAjusteDeConteoDto(ajuste);
      const rastro = { recurso: RECURSO_DE_AJUSTES_DE_CONTEO, registroId: ajuste.id };
      await auditoria.registrar({ ...rastro, accion: 'crear', anterior });
    }
    await publicadorEventos.publicar(nuevos.map((ajuste) => new AjusteDeConteoRegistrado(operador.empresaId, ajuste)));
  }
}
