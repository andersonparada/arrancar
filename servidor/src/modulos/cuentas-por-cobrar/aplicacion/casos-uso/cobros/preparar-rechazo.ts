import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { recibosDelCheque } from '../../../dominio/cobros/cheque-rechazado.js';
import type { RepositorioDeRechazos } from '../../puertos/puertos-de-rechazos.js';
import { CasoDeUsoConFuncion, requiere, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

export interface PreparacionDelRechazoDto {
  /** Solo si el turno del cheque sigue abierto: a quién preguntar por él, sin ningún monto. */
  preguntaPorLaCaja: { responsable: string } | null;
  /** En cuántos recibos salió el cheque: se rechazan todos. */
  recibos: number;
}

/** Lo que la ventana del rechazo necesita saber antes de enviar. */
export class PrepararRechazo extends CasoDeUsoConFuncion<string, PreparacionDelRechazoDto> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: { guardia: GuardiaDeFunciones; rechazos: RepositorioDeRechazos }) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado, CobroNoEsCheque, CobroNoVigente */
  protected async correr(_operador: Operador, cobroId: string): Promise<PreparacionDelRechazoDto> {
    const { rechazos } = this.dependencias;
    const delPago = await rechazos.bloquearElPago(cobroId);
    const pedido = delPago.find(({ id }) => id === cobroId);
    if (!pedido) throw new RecursoNoEncontrado('El cobro');
    const recibos = recibosDelCheque(pedido, delPago);
    const responsable = await rechazos.responsableDelTurnoConElCheque(recibos.map(({ id }) => id));
    return { preguntaPorLaCaja: responsable === null ? null : { responsable }, recibos: recibos.length };
  }
}
