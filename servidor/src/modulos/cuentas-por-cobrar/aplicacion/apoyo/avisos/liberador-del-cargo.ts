import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { dtoDeAplicacion } from '../../dto/aplicaciones.dto.js';
import type { ConsultasDeAplicaciones, RepositorioDeAplicaciones } from '../../puertos/puertos-de-aplicaciones.js';
import type { ConsultasDeCobros } from '../../puertos/puertos-de-cobros.js';
import { RECURSO_DE_APLICACIONES } from '../aplicaciones/dependencias-de-aplicaciones.js';
import { retirarAplicacion, type PiezasParaRetirar } from '../saldo-a-favor/retirar-aplicacion.js';

export interface DependenciasDelLiberador extends PiezasParaRetirar {
  aplicaciones: Pick<RepositorioDeAplicaciones, 'desactivar'>;
  consultasDeAplicaciones: ConsultasDeAplicaciones;
  lecturas: Pick<ConsultasDeCobros, 'nombreDelCliente'>;
  publicadorEventos: PublicadorEventos;
}

interface CargoPorLiberar {
  cargo: DocumentoPorCobrar;
  motivo: string;
}

/**
 * Suelta lo cobrado y las notas de un cargo que se ingresó desde «sin auxiliar» y cuya factura se anula: todo queda a
 * favor del cliente (§24.10-L6). Cada aplicación se quita con su rastro, como al quitarla a mano.
 */
export class LiberadorDelCargo {
  constructor(private readonly dependencias: DependenciasDelLiberador) {}

  /** Los recibos se bloquean antes que los cargos, el mismo orden que al aplicar y quitar. */
  bloquearCobros(documentoDeLibroId: string): Promise<void> {
    return this.dependencias.saldos.bloquearCobrosDelDocumento(documentoDeLibroId);
  }

  nombreDelCliente(clienteId: string): Promise<string | null> {
    return this.dependencias.lecturas.nombreDelCliente(clienteId);
  }

  /** @returns los centavos que quedaron libres a favor del cliente. */
  async liberar(operador: Operador, pedido: CargoPorLiberar): Promise<number> {
    return (await this.deLosCobros(operador, pedido)) + (await this.deLasNotas(pedido));
  }

  private async deLosCobros(operador: Operador, { cargo, motivo }: CargoPorLiberar): Promise<number> {
    const { saldos, publicadorEventos } = this.dependencias;
    let liberado = 0;
    for (const { id } of await saldos.aplicacionesDelCargo(cargo.id)) {
      await saldos.bloquear((await saldos.buscarAplicacion(id, false))!.cobroId);
      const aplicacion = await saldos.buscarAplicacion(id, true);
      if (!aplicacion?.vigente) continue;
      const eventos = await retirarAplicacion(this.dependencias, operador, { aplicacion, motivo });
      await publicadorEventos.publicar(eventos);
      liberado += aplicacion.montoCentavos;
    }
    return liberado;
  }

  private async deLasNotas({ cargo, motivo }: CargoPorLiberar): Promise<number> {
    const { consultasDeAplicaciones, aplicaciones, auditoria } = this.dependencias;
    let liberado = 0;
    for (const { aplicacion } of await consultasDeAplicaciones.vigentesDe(cargo)) {
      await auditoria.registrar({
        recurso: RECURSO_DE_APLICACIONES,
        registroId: aplicacion.id,
        accion: 'quitar',
        anterior: dtoDeAplicacion(aplicacion),
        motivo,
      });
      await aplicaciones.desactivar(aplicacion.id);
      liberado += aplicacion.montoCentavos;
    }
    return liberado;
  }
}
