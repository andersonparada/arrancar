import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { lineasDeCambio } from '../../../dominio/cambios.js';
import type { PresupuestoConRenglonesDto, RenglonDto, SolicitudDeCambio } from '../../dto/presupuesto.dto.js';
import { presupuestoExistente } from '../presupuestos/dependencias-de-presupuestos.js';
import { renglonLeido } from '../renglones/dependencias-de-renglones.js';
import {
  auditarCambio,
  exigirQueSeCambie,
  huellaDe,
  vigenteDe,
  yaAnotado,
  type DependenciasDeCambios,
  type Idempotencia,
} from './comun-de-cambios.js';

interface Solicitud {
  presupuestoId: string;
  solicitud: SolicitudDeCambio;
}

/** Los renglones que el cambio toca: uno, o dos en un traslado. */
interface Afectados {
  origen: RenglonDto;
  destino?: RenglonDto;
}

/** Lo que identifica a un cambio: con la misma clave debe llegar lo mismo. */
function idempotenciaDe({ presupuestoId, solicitud }: Solicitud): Idempotencia | null {
  const { clase, renglonId, renglonDestinoId, monto, motivo, claveDeIdempotencia: clave } = solicitud;
  const contenido = [presupuestoId, clase, renglonId, renglonDestinoId ?? null, aCentavos(monto), motivo];
  return clave ? { clave, huella: huellaDe(contenido) } : null;
}

export class RegistrarCambio {
  constructor(private readonly dependencias: DependenciasDeCambios) {}

  /**
   * Amplía, reduce o traslada en un presupuesto aprobado, sin tocar lo original. Repetido con la misma clave de
   * idempotencia no se anota otra vez.
   * @throws CambioDePresupuestoRechazado si no está aprobado o algún renglón quedaría bajo cero o sobre el máximo.
   * @throws PresupuestoInvalido si falta el motivo que la empresa exige.
   * @throws ClaveDeCambioReutilizada si la clave ya se usó con otros datos.
   */
  ejecutar(operador: Operador, pedido: Solicitud): Promise<PresupuestoConRenglonesDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const presupuesto = await presupuestoExistente(repositorio, pedido.presupuestoId);
      if (!(await yaAnotado(this.dependencias, idempotenciaDe(pedido)))) {
        const { motivo } = pedido.solicitud;
        await exigirQueSeCambie(this.dependencias, operador, { presupuesto, motivo });
        await this.registrar(pedido);
      }
      return consultas.obtener(pedido.presupuestoId);
    });
  }

  private async registrar(pedido: Solicitud): Promise<void> {
    const afectados = await this.afectados(pedido);
    await this.anotar(pedido, afectados);
    const { presupuestoId, solicitud } = pedido;
    const renglones = [afectados.origen, ...(afectados.destino ? [afectados.destino] : [])];
    await auditarCambio(this.dependencias, { presupuestoId, renglones, motivo: solicitud.motivo });
  }

  private async afectados({ presupuestoId, solicitud }: Solicitud): Promise<Afectados> {
    const leer = (id: string) => renglonLeido(this.dependencias, presupuestoId, id);
    const origen = await leer(solicitud.renglonId);
    const { renglonDestinoId } = solicitud;
    return { origen, destino: renglonDestinoId ? await leer(renglonDestinoId) : undefined };
  }

  private async anotar(pedido: Solicitud, { origen, destino }: Afectados): Promise<void> {
    const { clase, monto, motivo } = pedido.solicitud;
    const lineas = lineasDeCambio({
      clase,
      monto,
      renglon: vigenteDe(origen),
      destino: destino && vigenteDe(destino),
      trasladoId: randomUUID(),
    });
    await this.dependencias.renglones.agregarCambios(lineas, { motivo, idempotencia: idempotenciaDe(pedido) });
  }
}
