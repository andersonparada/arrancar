import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { MovimientoSinTransito, MovimientoYaConfirmado } from '../../../dominio/errores-de-movimientos.js';
import { CasoDeUsoConFuncion, requiere, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { NotaDeBancosCandidata } from '../../puertos/puertos-de-deposito-de-caja.js';
import type { DependenciasDeMovimientos } from '../../apoyo/movimientos/dependencias-de-movimientos.js';

type Dependencias = Pick<DependenciasDeMovimientos, 'consultas' | 'funciones' | 'notasDeBancos'> & {
  guardia: GuardiaDeFunciones;
};

/**
 * Las notas de crédito de Bancos que podrían confirmar un depósito en tránsito (VCJ-10): mismo monto, vigentes, sin otro
 * documento ni otro uso. Sin Bancos activo no hay ninguna. Solo lee; la ruta exige `movimientos.confirmar`.
 */
export class ListarNotasParaConfirmar extends CasoDeUsoConFuncion<string, NotaDeBancosCandidata[]> {
  readonly requisito = requiere('caja');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /**
   * @throws RecursoNoEncontrado si el movimiento no existe o el operador no ve su caja.
   * @throws MovimientoSinTransito si no es un depósito; MovimientoYaConfirmado si ya no está en tránsito.
   */
  protected async correr(operador: Operador, movimientoId: string): Promise<NotaDeBancosCandidata[]> {
    const { consultas, funciones, notasDeBancos } = this.dependencias;
    const deposito = await consultas.obtener(movimientoId);
    if (deposito.tipo !== 'deposito') throw new MovimientoSinTransito();
    if (deposito.confirmacion !== 'en_transito') throw new MovimientoYaConfirmado();
    if (!(await funciones.bancosActivo(operador.cuentaId))) return [];
    return notasDeBancos.candidatas(aCentavos(deposito.monto));
  }
}
