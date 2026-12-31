import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DevolucionDeVentaDto, SolicitudDeDevolucionDeVenta } from '../../dto/devolucion-de-venta.dto.js';
import type { DevolucionDeVentaNueva } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import {
  CORRELATIVO_DE_DEVOLUCIONES_DE_VENTA,
  RECURSO_DE_DEVOLUCIONES_DE_VENTA,
  type DependenciasDeDevolverVenta,
} from './dependencias.js';
import { DineroDevuelto } from './dinero-devuelto.js';
import { eventoDeDevolucionDeVenta } from './evento.js';
import { hashDelContenidoDeLaDevolucion } from './huella.js';
import type { NotaAnotada } from './nota-de-la-devolucion.js';
import type { PlanDeDevolucion } from './preparador.js';
import { rebajarLaVenta } from './rebaja-de-la-venta.js';
import { recibirLaMercaderia } from './recibir-la-mercaderia.js';

/** La devolución ya preparada y autorizada. */
export interface DevolucionAutorizada {
  operador: Operador;
  solicitud: SolicitudDeDevolucionDeVenta;
  plan: PlanDeDevolucion;
  hoy: string;
  autorizadorId: string | null;
  aceptacionId: string | null;
}

/** La nota que respalda la devolución: transcrita, certificada o ninguna. */
export type AnotarNota = () => Promise<NotaAnotada | null>;

const sinNota: AnotarNota = () => Promise.resolve(null);

/** Con qué y a quién se entregó el dinero, y de qué turno salió; nulos si no se entregó nada. */
function datosDeLaEntrega(
  solicitud: SolicitudDeDevolucionDeVenta,
  { turno, medio, porBancos }: Pick<PlanDeDevolucion, 'turno' | 'medio' | 'porBancos'>,
) {
  if (!medio) return { turnoId: null, medioId: null, referencia: null, recibidoPor: null, devueltoCon: null };
  return {
    turnoId: turno?.id.valor ?? null,
    medioId: medio.id,
    devueltoCon: porBancos,
    referencia: medio.clase === 'efectivo' ? null : solicitud.referencia?.trim() || null,
    recibidoPor: solicitud.recibidoPor!.trim(),
  };
}

const avisoDeRetencion = ({ retenidoCentavos }: PlanDeDevolucion): string[] =>
  retenidoCentavos > 0
    ? [
        `El cliente retuvo Q${deCentavos(retenidoCentavos)} de esta venta y ese dinero no se recibió: ` +
          'que su contador decida qué hacer con la constancia.',
      ]
    : [];

/** Lo que escribe una devolución, igual con nota transcrita, certificada o sin nota. */
export class EjecucionDeLaDevolucion {
  private readonly dinero: DineroDevuelto;

  constructor(private readonly dependencias: DependenciasDeDevolverVenta) {
    this.dinero = new DineroDevuelto(dependencias);
  }

  /** La nota antes que nada (la devolución la cita); la devolución antes que la rebaja, el dinero y las líneas. */
  async ejecutar(autorizada: DevolucionAutorizada, anotar: AnotarNota = sinNota) {
    const { operador, solicitud, plan } = autorizada;
    const nota = await anotar();
    const devolucion = await this.armar(autorizada, nota?.certificacionId ?? null);
    await this.dependencias.devolucionesDeVenta.agregar(devolucion);
    const recibir = { ...autorizada, perdida: solicitud.perdida };
    const deLaBodega = await recibirLaMercaderia(this.dependencias, recibir, devolucion);
    const abonoId = nota?.abonoId ?? (await this.rebaja(autorizada, devolucion));
    await this.dinero.entregar({ ...autorizada, devolucion, abonoId });
    await this.auditarYPublicar({ operador, plan, devolucionId: devolucion.id, hoy: devolucion.fecha });
    const avisos = [...(nota?.avisos ?? []), ...deLaBodega, ...avisoDeRetencion(plan)];
    return { ...(await this.leer(devolucion.id)), avisos };
  }

  async leer(devolucionId: string): Promise<DevolucionDeVentaDto> {
    return (await this.dependencias.devolucionesDeVenta.buscar(devolucionId))!;
  }

  /** La rebaja interna, solo si la devolución sin nota pasa por la cartera. */
  private rebaja({ operador, plan }: DevolucionAutorizada, devolucion: DevolucionDeVentaNueva): Promise<string | null> {
    if (!plan.reparto.porLaCartera) return Promise.resolve(null);
    return rebajarLaVenta(this.dependencias, { operador, plan, devolucion });
  }

  private async armar(
    autorizada: DevolucionAutorizada,
    certificacionId: string | null,
  ): Promise<DevolucionDeVentaNueva> {
    const { operador, solicitud, plan, hoy, autorizadorId } = autorizada;
    const { venta, reparto, totalCentavos, porRegularizar } = plan;
    const { numero, anio } = await this.dependencias.correlativos.siguiente(CORRELATIVO_DE_DEVOLUCIONES_DE_VENTA, hoy);
    return {
      ...{ id: crypto.randomUUID(), empresaId: operador.empresaId, numero, anioDeNumero: anio, fecha: hoy },
      ...{ ventaId: venta.id, cajaId: venta.cajaId, claseDeCaja: venta.claseDeCaja, clase: venta.clase },
      ...datosDeLaEntrega(solicitud, plan),
      claveDeIdempotencia: solicitud.claveDeIdempotencia,
      hashDelContenido: hashDelContenidoDeLaDevolucion(solicitud),
      total: deCentavos(totalCentavos),
      aLaDeuda: deCentavos(reparto.aLaDeudaCentavos),
      entregado: deCentavos(reparto.entregadoCentavos),
      aFavor: deCentavos(reparto.aFavorCentavos),
      saldoHeredado: deCentavos(reparto.heredadoCentavos),
      motivo: solicitud.motivo,
      ...{ certificacionId, porRegularizar },
      autorizacionId: autorizadorId ? (solicitud.autorizacionId ?? null) : null,
    };
  }

  private async auditarYPublicar({
    operador,
    plan,
    devolucionId,
    hoy,
  }: Pick<DevolucionAutorizada, 'operador' | 'plan' | 'hoy'> & { devolucionId: string }): Promise<void> {
    const { auditoria, publicadorDeEventos } = this.dependencias;
    const anterior = await this.leer(devolucionId);
    const entrada = { recurso: RECURSO_DE_DEVOLUCIONES_DE_VENTA, registroId: devolucionId };
    await auditoria.registrar({ ...entrada, accion: 'crear', anterior });
    await publicadorDeEventos.publicar([eventoDeDevolucionDeVenta({ operador, plan, devolucionId, fecha: hoy })]);
  }
}
