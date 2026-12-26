import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  AnulacionSinNadaQueConfirmar,
  AutorizacionNoSeQuita,
  ResolucionInvalida,
} from '../../../dominio/embargos/errores-de-embargo.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { AutorizacionDeEmbargo } from '../../puertos/puertos-de-embargos.js';
import { descuentoExistente } from '../descuentos/dependencias-de-descuentos.js';
import {
  exigirPermisosDeEmbargos,
  ubicacionDeLaOrden,
  type DependenciasDeEmbargos,
} from './dependencias-de-embargos.js';

type Datos = { id: string; motivo: string; vista: VistaDeDescuentos };

function motivoObligatorio(texto: string): string {
  const motivo = motivoValido(texto);
  if (motivo === null) throw new ResolucionInvalida('Escriba el motivo (de 10 a 300 caracteres).');
  return motivo;
}

/** Pide confirmar que una anulación hecha directo fue un error de registro, para que la orden deje de contar. */
export class SolicitarConfirmacionDeAnulacion {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /** @throws AnulacionSinNadaQueConfirmar, RecursoNoEncontrado o SolicitudYaPendiente. */
  ejecutar(operador: Operador, { id, motivo, vista }: Datos) {
    exigirPermisosDeEmbargos(vista);
    const escrito = motivoObligatorio(motivo);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { descuentos, solicitudes, autorizaciones } = this.dependencias;
      const ubicacion = await ubicacionDeLaOrden(descuentos, id);
      const { estado } = (await descuentoExistente(descuentos, id)).instantanea();
      if (estado !== 'anulado') throw new AnulacionSinNadaQueConfirmar();
      const solicitud = await solicitudes.pedir({ ...ubicacion, tipo: 'anular', motivo: escrito });
      return (await autorizaciones.obtener(solicitud))!;
    });
  }
}

/** Pide retirar una devolución o liberación ya autorizada que no se va a usar; lo aprueba otra persona. */
export class SolicitarQuitarAutorizacion {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /** @throws RecursoNoEncontrado, AutorizacionNoSeQuita o SolicitudYaPendiente. */
  ejecutar(operador: Operador, { id, motivo, vista }: Datos) {
    exigirPermisosDeEmbargos(vista);
    const escrito = motivoObligatorio(motivo);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { descuentos, solicitudes, autorizaciones, devoluciones } = this.dependencias;
      const quitada = await autorizaciones.obtener(id);
      if (!quitada) throw new RecursoNoEncontrado('La autorización');
      await devoluciones.bloquear(quitada.descuentoId);
      if (!(await this.sinUsar(quitada))) throw new AutorizacionNoSeQuita();
      const ubicacion = await ubicacionDeLaOrden(descuentos, quitada.descuentoId);
      const pedido = { ...ubicacion, tipo: 'quitar_autorizacion' as const, motivo: escrito, dejaSinEfectoAId: id };
      return (await autorizaciones.obtener(await solicitudes.pedir(pedido)))!;
    });
  }

  /** Autorizada y sin nada reintegrado ni pagado con ella. */
  private async sinUsar({ id, tipo, estado, monto }: AutorizacionDeEmbargo): Promise<boolean> {
    const { devoluciones, liberaciones } = this.dependencias;
    if (tipo === 'liberar' || tipo === 'reasignar')
      return estado === 'autorizada' && (await liberaciones.pagado(id)) === 0;
    const autorizada = await devoluciones.autorizada(id);
    return autorizada !== null && autorizada.disponibleCentavos >= aCentavos(monto ?? '0');
  }
}
