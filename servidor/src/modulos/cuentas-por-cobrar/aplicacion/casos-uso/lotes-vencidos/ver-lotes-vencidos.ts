import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import { escribePrecioEn } from '../../apoyo/ventas/permiso-del-precio.js';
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
  permisosDeUsuario: PermisosDeUsuario;
}

export class VerLotesVencidos extends CasoDeUsoConFuncion<OperacionConVencidos, VistaDeLotesVencidosDto, boolean> {
  readonly requisito = requiere('controlDeExistencias');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected override antesDeAbrir(operador: Operador, operacion: OperacionConVencidos): Promise<boolean> {
    const lineas = operacion.tipo === 'venta' ? operacion.lineas : [];
    return escribePrecioEn(this.dependencias.permisosDeUsuario, operador, lineas);
  }

  /**
   * Lo que se autorizaría: se revisa antes de pedir la contraseña, así quien autoriza ve todo y no autoriza en vano.
   * @throws Las de `PreparadorDeVencidos.calcular`.
   */
  protected async correr(
    operador: Operador,
    operacion: OperacionConVencidos,
    escribePrecio: boolean,
  ): Promise<VistaDeLotesVencidosDto> {
    const { preparador } = this.dependencias;
    const { caja, cliente, motivo, detalle } = await preparador.calcular(operador, operacion, escribePrecio);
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
