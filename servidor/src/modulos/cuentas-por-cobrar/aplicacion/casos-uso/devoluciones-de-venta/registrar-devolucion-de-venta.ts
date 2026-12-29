import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { ClaveDeIdempotenciaReutilizada } from '../../errores-de-ventas.js';
import { exigirMotivo } from '../../../dominio/motivo.js';
import type { DependenciasDeDevolverVenta } from '../../apoyo/devoluciones-de-venta/dependencias.js';
import { DineroDevuelto } from '../../apoyo/devoluciones-de-venta/dinero-devuelto.js';
import {
  EjecucionDeLaDevolucion,
  type DevolucionAutorizada,
} from '../../apoyo/devoluciones-de-venta/ejecucion-de-la-devolucion.js';
import { hashDelContenidoDeLaDevolucion } from '../../apoyo/devoluciones-de-venta/huella.js';
import { anotarLaNota } from '../../apoyo/devoluciones-de-venta/nota-de-la-devolucion.js';
import { PreparadorDeLaDevolucion } from '../../apoyo/devoluciones-de-venta/preparador.js';
import { autorizarDevolucion } from '../../apoyo/devoluciones-de-venta/segunda-persona.js';
import type { DevolucionDeVentaDto, SolicitudDeDevolucionDeVenta } from '../../dto/devolucion-de-venta.dto.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

export const PERMISO_DE_TRANSCRIBIR = 'cuentas-por-cobrar.dte.transcribir';

/** Anotar la nota de una factura exige además el permiso de transcribir. @throws AccesoDenegado */
function exigirPermisoDeLaNota({ nota }: SolicitudDeDevolucionDeVenta, asignaciones: AsignacionesDelUsuario): void {
  if (nota && !tienePermiso(asignaciones, PERMISO_DE_TRANSCRIBIR)) {
    throw new AccesoDenegado('Anotar la nota de una factura exige el permiso de transcribir documentos.');
  }
}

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
  private readonly ejecucion: EjecucionDeLaDevolucion;

  constructor(private readonly dependencias: DependenciasDeDevolverVenta) {
    super(dependencias.guardia);
    this.preparador = new PreparadorDeLaDevolucion(dependencias);
    this.dinero = new DineroDevuelto(dependencias);
    this.ejecucion = new EjecucionDeLaDevolucion(dependencias);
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
    const { nota } = autorizada.solicitud;
    const { plan } = autorizada;
    return this.ejecucion.ejecutar(autorizada, () =>
      nota ? anotarLaNota(this.dependencias, { operador, plan, nota }) : Promise.resolve(null),
    );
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
    return this.ejecucion.leer(previa.id);
  }

  private async autorizar(operador: Operador, solicitud: SolicitudDeDevolucionDeVenta): Promise<DevolucionAutorizada> {
    const plan = await this.preparador.preparar(solicitud, operador);
    const hoy = await this.dependencias.reloj.hoy(operador);
    const revision = { operador, solicitud, plan, hoy };
    const autorizadorId = await autorizarDevolucion(this.dependencias, revision);
    const aceptacionId = await this.dinero.exigirAceptacion({ ...revision, autorizadorId });
    return { ...revision, autorizadorId, aceptacionId };
  }
}
