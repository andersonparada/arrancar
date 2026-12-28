import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { SolicitudYaPendiente } from '../../../dominio/embargos/errores-de-embargo.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type {
  NuevaSolicitud,
  ReglasDeSegundaPersona,
  RepositorioDeAutorizaciones,
} from '../../puertos/puertos-de-embargos.js';

export const RECURSO_DE_AUTORIZACIONES = 'planilla.autorizaciones-de-embargos';

/** El aviso de que el cambio espera a otra persona; no nombra ninguna otra orden. */
export const AVISO_POR_AUTORIZAR: AvisoDePago = {
  codigo: 'queda_por_autorizar',
  detalle: 'El cambio queda por autorizar: lo aprueba otra persona y mientras tanto rige el dato de antes',
};

const AVISO_DE_ALTA: AvisoDePago = {
  codigo: 'queda_por_autorizar',
  detalle:
    'La orden se guardó y retiene desde su fecha de inicio, pero su fecha de recepción queda por confirmar por otra persona',
};

export interface DependenciasDeSolicitudes {
  reglas: ReglasDeSegundaPersona;
  autorizaciones: RepositorioDeAutorizaciones;
  auditoria: Auditoria;
}

/** Deja por autorizar lo que no hace una sola persona sobre un embargo (§43.6). */
export class SolicitudesDeEmbargo {
  constructor(private readonly dependencias: DependenciasDeSolicitudes) {}

  get reglas(): ReglasDeSegundaPersona {
    return this.dependencias.reglas;
  }

  /** @throws SolicitudYaPendiente */
  async pedir(solicitud: Omit<NuevaSolicitud, 'id'>): Promise<string> {
    const { autorizaciones, auditoria } = this.dependencias;
    if (await autorizaciones.hayPendiente(solicitud.descuentoId, solicitud.tipo)) throw new SolicitudYaPendiente();
    const id = Identificador.nuevo().valor;
    await autorizaciones.solicitar({ ...solicitud, id });
    await auditoria.registrar({
      recurso: RECURSO_DE_AUTORIZACIONES,
      registroId: id,
      accion: 'crear',
      anterior: await autorizaciones.obtener(id),
    });
    return id;
  }

  /** La orden anterior a otra se guarda y retiene, con su fecha por confirmar. */
  async altaAnterior(orden: Pick<NuevaSolicitud, 'empresaId' | 'descuentoId' | 'localidadId' | 'grupoDePagoId'>) {
    if (!(await this.reglas.necesitaAltaAnterior(orden.descuentoId))) return [];
    const motivo = 'Orden con fecha de recepción anterior a otra que todavía cuenta';
    await this.pedir({ ...orden, tipo: 'alta_anterior', motivo });
    return [AVISO_DE_ALTA];
  }
}
