import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { LineaDevuelta } from '../../../dominio/cobros/cargo-por-devolucion.js';
import { recibosDelCheque } from '../../../dominio/cobros/cheque-rechazado.js';
import type { Cobro } from '../../../dominio/cobros/cobro.js';
import { devolucionesDelRechazo, type DevolucionDelRechazoDto } from '../../dto/preparacion-del-rechazo.dto.js';
import type { RepositorioDeAjustes } from '../../puertos/puertos-de-ajustes.js';
import type { RepositorioDeAnulacionDeCobros } from '../../puertos/puertos-de-anulacion.js';
import type { RepositorioDeRechazos } from '../../puertos/puertos-de-rechazos.js';
import { CasoDeUsoConFuncion, requiere, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

export interface PreparacionDelRechazoDto {
  /** Solo si el turno del cheque sigue abierto: a quién preguntar por él, sin ningún monto de la caja. */
  preguntaPorLaCaja: { responsable: string } | null;
  /** En cuántos recibos salió el cheque: se rechazan todos. */
  recibos: number;
  /** Lo que ya se devolvió de este cheque: quedará cobrándose. */
  devoluciones: DevolucionDelRechazoDto[];
  /** Lo que el cliente quedará debiendo por este cheque: lo que cubrió más lo devuelto. */
  deudaDespues: string;
}

export interface DependenciasDePreparar {
  guardia: GuardiaDeFunciones;
  rechazos: RepositorioDeRechazos;
  anulaciones: Pick<RepositorioDeAnulacionDeCobros, 'aplicacionesVigentes'>;
  ajustes: Pick<RepositorioDeAjustes, 'vigentesDelCobro'>;
}

/** Lo que la ventana del rechazo necesita saber antes de enviar. */
export class PrepararRechazo extends CasoDeUsoConFuncion<string, PreparacionDelRechazoDto> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDePreparar) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado, CobroNoEsCheque, CobroNoVigente */
  protected async correr(_operador: Operador, cobroId: string): Promise<PreparacionDelRechazoDto> {
    const { rechazos } = this.dependencias;
    const delPago = await rechazos.bloquearElPago(cobroId);
    const pedido = delPago.find(({ id }) => id === cobroId);
    if (!pedido) throw new RecursoNoEncontrado('El cobro');
    const recibos = recibosDelCheque(pedido, delPago);
    const ids = recibos.map(({ id }) => id);
    const responsable = await rechazos.responsableDelTurnoConElCheque(ids);
    const lineas = await rechazos.lineasDevueltas(ids);
    return {
      preguntaPorLaCaja: responsable === null ? null : { responsable },
      recibos: recibos.length,
      devoluciones: devolucionesDelRechazo(lineas),
      deudaDespues: deCentavos(await this.deuda(recibos, lineas)),
    };
  }

  /** Lo que los recibos abonan y perdonaron, que vuelve a deberse, más lo devuelto. */
  private async deuda(recibos: readonly Cobro[], lineas: readonly LineaDevuelta[]): Promise<number> {
    const { anulaciones, ajustes } = this.dependencias;
    const montos = lineas.map(({ montoCentavos }) => montoCentavos);
    for (const { id } of recibos) {
      const cubierto = [...(await anulaciones.aplicacionesVigentes(id)), ...(await ajustes.vigentesDelCobro(id))];
      montos.push(...cubierto.map(({ montoCentavos }) => montoCentavos));
    }
    return montos.reduce((suma, monto) => suma + monto, 0);
  }
}
