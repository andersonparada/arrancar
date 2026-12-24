import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import { AplicacionNoVigente } from '../../../dominio/errores-de-aplicaciones.js';
import { CobroNoSeAnulaAqui, CobroNoVigente } from '../../../dominio/errores-de-saldos.js';
import type { DependenciasDeSaldoAFavor } from '../../apoyo/saldo-a-favor/dependencias-de-saldo-a-favor.js';
import { exigirDesdeElInicio } from '../../apoyo/fecha-desde-el-inicio.js';
import { retirarAplicacion } from '../../apoyo/saldo-a-favor/retirar-aplicacion.js';
import { soltarCargo } from '../../apoyo/saldo-a-favor/soltar-cargo.js';
import type { AplicacionDeSaldo } from '../../puertos/puertos-de-saldo-a-favor.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface PeticionParaQuitarAplicacion {
  aplicacionId: string;
  motivo: string;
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

  /** @throws MotivoInvalido, RecursoNoEncontrado, AplicacionNoVigente, CobroNoVigente, CobroNoSeAnulaAqui, FechaAnteriorAlInicio */
  protected async correr(operador: Operador, pedido: PeticionParaQuitarAplicacion): Promise<void> {
    const motivo = motivoValido(pedido.motivo);
    const aplicacion = await this.bloqueada(pedido.aplicacionId);
    const fecha = await this.dependencias.reloj.hoy(operador);
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, { fecha, reabreSaldo: true });
    const eventos = await retirarAplicacion(this.dependencias, operador, { aplicacion, motivo });
    await soltarCargo(this.dependencias, operador, aplicacion.cargoId);
    await this.dependencias.publicadorEventos.publicar(eventos);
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
}
