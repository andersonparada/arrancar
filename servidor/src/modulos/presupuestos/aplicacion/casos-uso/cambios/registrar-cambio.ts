import { createHash, randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { lineasDeCambio, type RenglonVigente } from '../../../dominio/cambios.js';
import { CambioDePresupuestoRechazado, PresupuestoInvalido } from '../../../dominio/errores-de-presupuestos.js';
import { ClaveDeCambioReutilizada } from '../../errores-de-cambios.js';
import type { PresupuestoConRenglonesDto, RenglonDto, SolicitudDeCambio } from '../../dto/presupuesto.dto.js';
import { presupuestoExistente, type DependenciasDePresupuestos } from '../presupuestos/dependencias-de-presupuestos.js';
import { renglonLeido, type DependenciasDeRenglones } from '../renglones/dependencias-de-renglones.js';

export interface DependenciasDeCambios extends DependenciasDeRenglones, DependenciasDePresupuestos {
  /** `presupuestos.cambios.exigir_motivo` de la empresa. */
  exigirMotivo: (operador: Operador) => Promise<boolean>;
}

interface Solicitud {
  presupuestoId: string;
  solicitud: SolicitudDeCambio;
}

/** Los renglones que el cambio toca: uno, o dos en un traslado. */
interface Afectados {
  origen: RenglonDto;
  destino?: RenglonDto;
}

const vigenteDe = ({ id, mide, montoVigente }: RenglonDto): RenglonVigente => ({
  id,
  mide,
  vigenteEnCentavos: aCentavos(montoVigente),
});

/** Lo que identifica a un cambio: con la misma clave debe llegar lo mismo. */
function huellaDe({ presupuestoId, solicitud }: Solicitud): string {
  const { clase, renglonId, renglonDestinoId, monto, motivo } = solicitud;
  const contenido = [presupuestoId, clase, renglonId, renglonDestinoId ?? null, aCentavos(monto), motivo];
  return createHash('sha256').update(JSON.stringify(contenido)).digest('hex');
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
      if (!(await this.yaAnotado(pedido))) {
        if (presupuesto.instantanea().estado !== 'aprobado')
          throw new CambioDePresupuestoRechazado('Solo un presupuesto aprobado se amplía, se reduce o se traslada.');
        if (!pedido.solicitud.motivo && (await this.dependencias.exigirMotivo(operador)))
          throw new PresupuestoInvalido('Escriba el motivo del cambio.');
        await this.registrar(pedido);
      }
      return consultas.obtener(pedido.presupuestoId);
    });
  }

  private async yaAnotado(pedido: Solicitud): Promise<boolean> {
    const clave = pedido.solicitud.claveDeIdempotencia;
    const huella = clave ? await this.dependencias.renglones.huellaDeClave(clave) : null;
    if (huella === null) return false;
    if (huella !== huellaDe(pedido)) throw new ClaveDeCambioReutilizada();
    return true;
  }

  /** La auditoría guarda cómo estaban los renglones que se tocan, no el presupuesto entero. */
  private async registrar(pedido: Solicitud): Promise<void> {
    const afectados = await this.afectados(pedido);
    await this.anotar(pedido, afectados);
    await this.dependencias.auditoria.registrar({
      recurso: 'presupuestos.presupuestos',
      registroId: pedido.presupuestoId,
      accion: 'corregir',
      anterior: { renglones: [afectados.origen, ...(afectados.destino ? [afectados.destino] : [])] },
      motivo: pedido.solicitud.motivo,
    });
  }

  private async afectados({ presupuestoId, solicitud }: Solicitud): Promise<Afectados> {
    const leer = (id: string) => renglonLeido(this.dependencias, presupuestoId, id);
    const origen = await leer(solicitud.renglonId);
    const { renglonDestinoId } = solicitud;
    return { origen, destino: renglonDestinoId ? await leer(renglonDestinoId) : undefined };
  }

  private async anotar(pedido: Solicitud, { origen, destino }: Afectados): Promise<void> {
    const { clase, monto, motivo, claveDeIdempotencia: clave } = pedido.solicitud;
    const lineas = lineasDeCambio({
      clase,
      monto,
      renglon: vigenteDe(origen),
      destino: destino && vigenteDe(destino),
      trasladoId: randomUUID(),
    });
    const idempotencia = clave ? { clave, huella: huellaDe(pedido) } : null;
    await this.dependencias.renglones.agregarCambios(lineas, { motivo, idempotencia });
  }
}
