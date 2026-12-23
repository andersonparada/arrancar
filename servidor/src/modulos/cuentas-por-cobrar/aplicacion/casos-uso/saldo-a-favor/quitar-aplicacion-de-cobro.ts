import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import { motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import { AplicacionNoVigente } from '../../../dominio/errores-de-aplicaciones.js';
import { CobroNoSeAnulaAqui, CobroNoVigente } from '../../../dominio/errores-de-saldos.js';
import { SaldoAFavorDesaplicado } from '../../../dominio/eventos-de-saldo.js';
import { anularElAjuste } from '../../apoyo/ajustes/anular-el-ajuste.js';
import {
  RECURSO_DE_APLICACIONES_DE_COBROS,
  type DependenciasDeSaldoAFavor,
} from '../../apoyo/saldo-a-favor/dependencias-de-saldo-a-favor.js';
import { anularElCruce } from '../../apoyo/saldo-a-favor/anular-el-cruce.js';
import { soltarCargo } from '../../apoyo/saldo-a-favor/soltar-cargo.js';
import type { AplicacionDeSaldo } from '../../puertos/puertos-de-saldo-a-favor.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface PeticionParaQuitarAplicacion {
  aplicacionId: string;
  motivo: string;
}

interface Retiro {
  aplicacion: AplicacionDeSaldo;
  motivo: string;
  /** El día en que se quita. */
  fecha: string;
}

/**
 * Quita la aplicación de un recibo a un cargo: el monto vuelve a favor del cliente y a lo que debe el cargo (la
 * aplicación no se borra: queda sin vigencia). Anula con ella el cruce que la autorizó y la diferencia menor que ese
 * cobro perdonó en el mismo cargo, y deja rastro de todo en la misma transacción.
 */
export class QuitarAplicacionDeCobro extends CasoDeUsoConFuncion<PeticionParaQuitarAplicacion, void> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeSaldoAFavor) {
    super(dependencias.guardia);
  }

  /** @throws MotivoInvalido, RecursoNoEncontrado, AplicacionNoVigente, CobroNoVigente, CobroNoSeAnulaAqui */
  protected async correr(operador: Operador, pedido: PeticionParaQuitarAplicacion): Promise<void> {
    const motivo = motivoValido(pedido.motivo);
    const aplicacion = await this.bloqueada(pedido.aplicacionId);
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_APLICACIONES_DE_COBROS,
      registroId: aplicacion.id,
      accion: 'quitar',
      anterior: { ...aplicacion, montoCentavos: undefined, monto: deCentavos(aplicacion.montoCentavos) },
      motivo,
    });
    await this.dependencias.saldos.desactivarAplicacion(aplicacion.id);
    const fecha = await this.dependencias.reloj.hoy(operador);
    const eventos = await this.deshacerLoLigado(operador, { aplicacion, motivo, fecha });
    await soltarCargo(this.dependencias, operador, aplicacion.cargoId);
    const { vigente: _vigente, id: _id, ...datos } = aplicacion;
    // La reversa es del día en que se quitó: no cambia el período en que se había aplicado.
    const desaplicado = new SaldoAFavorDesaplicado({ empresaId: operador.empresaId, ...datos, fecha });
    await this.dependencias.publicadorEventos.publicar([desaplicado, ...eventos]);
  }

  /** La aplicación con su recibo y su cargo bloqueados; se vuelve a leer por si otra petición la quitó. */
  private async bloqueada(aplicacionId: string): Promise<AplicacionDeSaldo> {
    const { saldos, documentos } = this.dependencias;
    const previa = await saldos.buscarAplicacion(aplicacionId, false);
    if (!previa) throw new RecursoNoEncontrado('La aplicación');
    const cobro = await saldos.bloquear(previa.cobroId);
    if (cobro?.estado !== 'vigente') throw new CobroNoVigente();
    if (cobro.forma === 'cuenta_de_apertura') throw new CobroNoSeAnulaAqui();
    await documentos.buscarPorId(previa.cargoId, true);
    const aplicacion = await saldos.buscarAplicacion(aplicacionId, true);
    if (!aplicacion?.vigente) throw new AplicacionNoVigente();
    return aplicacion;
  }

  private async deshacerLoLigado(operador: Operador, retiro: Retiro): Promise<EventoDominio[]> {
    const { aplicacion, motivo, fecha } = retiro;
    const { ajustes } = this.dependencias;
    if (aplicacion.cruceId) await anularElCruce(this.dependencias, operador, { cruceId: aplicacion.cruceId, motivo });
    const delCobro = await ajustes.vigentesDelCobro(aplicacion.cobroId);
    const eventos: EventoDominio[] = [];
    for (const ajuste of delCobro.filter(({ documentoId }) => documentoId === aplicacion.cargoId)) {
      eventos.push(await anularElAjuste(this.dependencias, operador, { ajuste, motivo, fecha }));
    }
    return eventos;
  }
}
