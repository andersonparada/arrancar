import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { REGLAS_DE_ACCION } from '../../../dominio/acciones-autorizables.js';
import { textoDelSolicitante } from '../../../dominio/solicitante.js';
import type { Autorizantes } from '../../apoyo/autorizaciones/autorizantes.js';
import type { PreparadorDeVencidos } from '../../apoyo/vencidos/preparador-de-vencidos.js';
import type { OperacionConVencidos, VistaDeLotesVencidosDto } from '../../dto/lotes-vencidos.dto.js';
import { CasoDeUsoConFuncion, requiere, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { ConsultasDeSolicitantes } from '../../puertos/puertos-de-solicitantes.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  preparador: PreparadorDeVencidos;
  autorizantes: Pick<Autorizantes, 'hayQuienAutorice'>;
  solicitantes: ConsultasDeSolicitantes;
}

export class VerLotesVencidos extends CasoDeUsoConFuncion<OperacionConVencidos, VistaDeLotesVencidosDto> {
  readonly requisito = requiere('controlDeExistencias');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /**
   * Lo que se autorizaría: se revisa antes de pedir la contraseña, así quien autoriza ve todo y no autoriza en vano.
   * @throws Las de `PreparadorDeVencidos.calcular`.
   */
  protected async correr(operador: Operador, operacion: OperacionConVencidos): Promise<VistaDeLotesVencidosDto> {
    const { caja, cliente, motivo, detalle } = await this.dependencias.preparador.calcular(operador, operacion);
    const regla = REGLAS_DE_ACCION.vender_lote_vencido;
    return {
      lotes: detalle.lotes.map(({ loteId: _lote, ...lote }) => lote),
      monto: deCentavos(detalle.montoEnCentavos),
      cliente,
      solicitante: textoDelSolicitante(await this.dependencias.solicitantes.delUsuario(operador.usuarioId)),
      motivo,
      hayQuienAutorice: await this.dependencias.autorizantes.hayQuienAutorice({ operador, caja, regla }),
    };
  }
}
