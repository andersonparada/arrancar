import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { ClaveDeIdempotenciaReutilizada } from '../../errores-de-ventas.js';
import { exigirMotivo } from '../../../dominio/motivo.js';
import type { DependenciasDeDevolverVenta } from '../../apoyo/devoluciones-de-venta/dependencias.js';
import {
  CORRELATIVO_DE_DEVOLUCIONES_DE_VENTA,
  RECURSO_DE_DEVOLUCIONES_DE_VENTA,
} from '../../apoyo/devoluciones-de-venta/dependencias.js';
import { DineroDevuelto } from '../../apoyo/devoluciones-de-venta/dinero-devuelto.js';
import { eventoDeDevolucionDeVenta } from '../../apoyo/devoluciones-de-venta/evento.js';
import { hashDelContenidoDeLaDevolucion } from '../../apoyo/devoluciones-de-venta/huella.js';
import { anotarLaNota } from '../../apoyo/devoluciones-de-venta/nota-de-la-devolucion.js';
import { recibirMercaderia } from '../../apoyo/devoluciones-de-venta/mercaderia-devuelta.js';
import { PreparadorDeLaDevolucion, type PlanDeDevolucion } from '../../apoyo/devoluciones-de-venta/preparador.js';
import { rebajarLaVenta } from '../../apoyo/devoluciones-de-venta/rebaja-de-la-venta.js';
import { autorizarDevolucion } from '../../apoyo/devoluciones-de-venta/segunda-persona.js';
import type { DevolucionDeVentaDto, SolicitudDeDevolucionDeVenta } from '../../dto/devolucion-de-venta.dto.js';
import type { DevolucionDeVentaNueva } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

interface Autorizada {
  operador: Operador;
  solicitud: SolicitudDeDevolucionDeVenta;
  plan: PlanDeDevolucion;
  hoy: string;
  autorizadorId: string | null;
  aceptacionId: string | null;
}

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

export const PERMISO_DE_TRANSCRIBIR = 'cuentas-por-cobrar.dte.transcribir';

/** Anotar la nota de una factura exige además el permiso de transcribir. @throws AccesoDenegado */
function exigirPermisoDeLaNota({ nota }: SolicitudDeDevolucionDeVenta, asignaciones: AsignacionesDelUsuario): void {
  if (nota && !tienePermiso(asignaciones, PERMISO_DE_TRANSCRIBIR)) {
    throw new AccesoDenegado('Anotar la nota de una factura exige el permiso de transcribir documentos.');
  }
}

const avisoDeRetencion = ({ retenidoCentavos }: PlanDeDevolucion): string[] =>
  retenidoCentavos > 0
    ? [
        `El cliente retuvo Q${deCentavos(retenidoCentavos)} de esta venta y ese dinero no se recibió: ` +
          'que su contador decida qué hacer con la constancia.',
      ]
    : [];

export class RegistrarDevolucionDeVenta extends CasoDeUsoConFuncion<
  SolicitudDeDevolucionDeVenta,
  DevolucionDeVentaDto,
  AsignacionesDelUsuario
> {
  readonly requisito = bajandoElDinero(
    segunLaOperacion('Devolver no exige una función; con deuda o saldo a favor exige la cartera y toma el candado'),
  );

  private readonly preparador: PreparadorDeLaDevolucion;
  private readonly dinero: DineroDevuelto;

  constructor(private readonly dependencias: DependenciasDeDevolverVenta) {
    super(dependencias.guardia);
    this.preparador = new PreparadorDeLaDevolucion(dependencias);
    this.dinero = new DineroDevuelto(dependencias);
  }

  protected override antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    // Antes de abrir la transacción: `PermisosDeUsuario` usa su propia conexión del grupo.
    return this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
  }

  /**
   * Devuelve parte (o todo) de una venta: la venta no se edita. La mercadería vuelve a su bodega y lote, el dinero baja
   * primero la deuda de esa venta y el sobrante se entrega o queda a favor. Todo en una transacción, una sola vez por
   * clave.
   * @throws Los de `PreparadorDeLaDevolucion`, MotivoInvalido, ClaveDeIdempotenciaReutilizada, los de la segunda
   * persona, EfectivoInsuficienteParaDevolver, RequiereInventarios o MesCerrado.
   */
  protected async correr(
    operador: Operador,
    solicitud: SolicitudDeDevolucionDeVenta,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<DevolucionDeVentaDto> {
    exigirPermisoDeLaNota(solicitud, asignaciones);
    const motivo = exigirMotivo(solicitud.motivo);
    const previa = await this.reintento(solicitud);
    if (previa) return previa;
    const autorizada = await this.autorizar(operador, { ...solicitud, motivo });
    const { id, avisos } = await this.guardar(autorizada);
    await this.auditarYPublicar(autorizada, id);
    return { ...(await this.leer(id)), avisos };
  }

  /** Con la venta bloqueada: el reintento a la vez espera a quien la guarda. */
  private async reintento(solicitud: SolicitudDeDevolucionDeVenta): Promise<DevolucionDeVentaDto | null> {
    const { devolucionesDeVenta } = this.dependencias;
    if (!(await devolucionesDeVenta.bloquearVenta(solicitud.ventaId))) throw new RecursoNoEncontrado('La venta');
    const previa = await devolucionesDeVenta.porClave(solicitud.claveDeIdempotencia);
    if (!previa) return null;
    if (previa.hashDelContenido !== hashDelContenidoDeLaDevolucion(solicitud)) {
      throw new ClaveDeIdempotenciaReutilizada();
    }
    return this.leer(previa.id);
  }

  private async autorizar(operador: Operador, solicitud: SolicitudDeDevolucionDeVenta): Promise<Autorizada> {
    const plan = await this.preparador.preparar(solicitud, operador);
    const hoy = await this.dependencias.reloj.hoy(operador);
    const revision = { operador, solicitud, plan, hoy };
    const autorizadorId = await autorizarDevolucion(this.dependencias, revision);
    const aceptacionId = await this.dinero.exigirAceptacion({ ...revision, autorizadorId });
    return { ...revision, autorizadorId, aceptacionId };
  }

  /** La nota antes que nada (la devolución la cita); la devolución antes que la rebaja, el dinero y las líneas. */
  private async guardar(autorizada: Autorizada): Promise<{ id: string; avisos: string[] }> {
    const { operador, solicitud, plan } = autorizada;
    const nota = solicitud.nota
      ? await anotarLaNota(this.dependencias, { operador, plan, nota: solicitud.nota })
      : null;
    const devolucion = await this.armar(autorizada, nota?.certificacionId ?? null);
    await this.dependencias.devolucionesDeVenta.agregar(devolucion);
    await this.recibirLaMercaderia(autorizada, devolucion);
    const abonoId = nota?.abonoId ?? (await this.rebaja(autorizada, devolucion));
    await this.dinero.entregar({ ...autorizada, devolucion, abonoId });
    return { id: devolucion.id, avisos: [...(nota?.avisos ?? []), ...avisoDeRetencion(plan)] };
  }

  private async recibirLaMercaderia(
    { operador, plan, hoy }: Autorizada,
    { ventaId, cajaId, claseDeCaja, id: devolucionId, motivo }: DevolucionDeVentaNueva,
  ): Promise<void> {
    const lineas = await recibirMercaderia(this.dependencias, {
      ...{ operador, filas: plan.filas, fecha: hoy, motivo },
      cabecera: { devolucionId, ventaId, cajaId, claseDeCaja },
    });
    await this.dependencias.devolucionesDeVenta.agregarLineas(lineas);
  }

  /** La rebaja interna, solo si la devolución sin factura pasa por la cartera. */
  private rebaja({ operador, plan }: Autorizada, devolucion: DevolucionDeVentaNueva): Promise<string | null> {
    if (!plan.reparto.porLaCartera) return Promise.resolve(null);
    return rebajarLaVenta(this.dependencias, { operador, plan, devolucion });
  }

  private async armar(autorizada: Autorizada, certificacionId: string | null): Promise<DevolucionDeVentaNueva> {
    const { operador, solicitud, plan, hoy, autorizadorId } = autorizada;
    const { venta, reparto, totalCentavos } = plan;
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
      motivo: solicitud.motivo,
      certificacionId,
      autorizacionId: autorizadorId ? (solicitud.autorizacionId ?? null) : null,
    };
  }

  private async auditarYPublicar({ operador, plan, hoy }: Autorizada, devolucionId: string): Promise<void> {
    const { auditoria, publicadorDeEventos } = this.dependencias;
    const anterior = await this.leer(devolucionId);
    await auditoria.registrar({
      recurso: RECURSO_DE_DEVOLUCIONES_DE_VENTA,
      registroId: devolucionId,
      accion: 'crear',
      anterior,
    });
    await publicadorDeEventos.publicar([eventoDeDevolucionDeVenta({ operador, plan, devolucionId, fecha: hoy })]);
  }

  private async leer(devolucionId: string): Promise<DevolucionDeVentaDto> {
    return (await this.dependencias.devolucionesDeVenta.buscar(devolucionId))!;
  }
}
