import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { NoHayQueSustituir } from '../../../dominio/errores-de-facturas.js';
import { fechaDeLaSustitucion } from '../../../dominio/reemision-de-factura.js';
import type { CertificacionDeLaVenta } from '../../apoyo/ventas/certificador/certificacion-de-la-venta.js';
import { recibosDeLaVenta } from '../../apoyo/ventas/cartera-de-venta.js';
import type { DependenciasDeCarteraDeVenta } from '../../apoyo/ventas/dependencias-de-cartera-de-venta.js';
import { RECURSO_DE_VENTAS } from '../../apoyo/ventas/dependencias-de-ventas.js';
import { exigirQuienVende } from '../../apoyo/ventas/exigir-quien-vende.js';
import type { VentaDto } from '../../dto/venta.dto.js';
import { CasoDeUsoConFuncion, segunLaOperacion, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { AjustesDeFacturas, SolicitudesDeLaVenta } from '../../puertos/puertos-de-certificacion-de-venta.js';
import type { FacturasDeVentas } from '../../puertos/puertos-de-factura-electronica.js';
import type { ModulosDeLaCertificacion } from '../../puertos/puertos-de-formas-con-certificador.js';
import type { NotasDeVenta } from '../../puertos/puertos-de-notas-de-venta.js';
import type { TramitesFel } from '../../puertos/puertos-de-tramites-fel.js';
import type { VentasQueSeSustituyen } from '../../puertos/puertos-de-venta-certificada.js';
import type { ConsultasDeVentas } from '../../puertos/puertos-de-ventas.js';

export interface DependenciasDeSustituirFactura {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  reloj: { hoy(operador: Operador): Promise<string> };
  modulos: ModulosDeLaCertificacion;
  ventas: VentasQueSeSustituyen;
  consultas: ConsultasDeVentas;
  cartera: DependenciasDeCarteraDeVenta;
  ajustes: AjustesDeFacturas;
  facturas: Pick<FacturasDeVentas, 'solicitud'>;
  solicitudes: SolicitudesDeLaVenta;
  certificacion: CertificacionDeLaVenta;
  notas: Pick<NotasDeVenta, 'deLaVenta'>;
  tramites: Pick<TramitesFel, 'vivoDeLaVenta'>;
}

/**
 * «Emitir la factura que la sustituye» (§8.6): pide al certificador otra factura de la misma venta, con los mismos
 * datos. La venta, su cargo, sus recibos y su salida no se tocan; al certificarse cambia la numeración.
 */
export class SustituirFactura extends CasoDeUsoConFuncion<{ ventaId: string }, VentaDto> {
  readonly requisito = segunLaOperacion('Vuelve a pedir la factura de una venta ya hecha: no mueve caja ni cartera.');

  constructor(private readonly dependencias: DependenciasDeSustituirFactura) {
    super(dependencias.guardia);
  }

  protected override async antesDeAbrir(operador: Operador): Promise<void> {
    exigirQuienVende(operador);
  }

  /**
   * @throws RecursoNoEncontrado, NoHayQueSustituir, SustitucionFueraDelMes, SolicitudEnCurso y las de pedir una
   *   factura.
   */
  protected async correr(operador: Operador, { ventaId }: { ventaId: string }): Promise<VentaDto> {
    await this.dependencias.modulos.exigirActivos(operador);
    const fecha = await this.fechaDe(operador, ventaId);
    const anterior = await this.dependencias.consultas.obtener(ventaId);
    const reemplazaAId = await this.anterior(operador, ventaId);
    await this.dependencias.certificacion.pedir(operador, ventaId, { fecha, reemplazaAId });
    await this.dependencias.auditoria.registrar({
      ...{ recurso: RECURSO_DE_VENTAS, registroId: ventaId, accion: 'corregir', anterior },
      motivo: 'La SAT rechazó la factura: se emite la que la sustituye.',
    });
    const venta = await this.dependencias.consultas.obtener(ventaId);
    return { ...venta, recibos: await recibosDeLaVenta(this.dependencias.cartera, ventaId) };
  }

  private async fechaDe(operador: Operador, ventaId: string): Promise<string> {
    const { ventas, reloj, ajustes } = this.dependencias;
    const venta = await ventas.tomarParaSustituir(ventaId);
    if (!venta) throw new RecursoNoEncontrado('La venta');
    const { certificacion, estado } = venta;
    if (estado !== 'vigente' || certificacion?.estadoSat !== 'rechazado' || (await this.tieneOtroPapel(ventaId))) {
      throw new NoHayQueSustituir();
    }
    const momento = { hoy: await reloj.hoy(operador), plazo: await ajustes.plazoDeEmision(operador) };
    return fechaDeLaSustitucion(certificacion.fechaDeEmision, momento);
  }

  private async tieneOtroPapel(ventaId: string): Promise<boolean> {
    const { notas, tramites } = this.dependencias;
    if (await tramites.vivoDeLaVenta(ventaId)) return true;
    return (await notas.deLaVenta(ventaId)).some((nota) => nota.estado !== 'rechazada');
  }

  /** La rechazada por la SAT o, si una sustituta ya falló en el certificador, esa. */
  private async anterior(operador: Operador, ventaId: string): Promise<string | null> {
    const { facturas, solicitudes } = this.dependencias;
    const ultima = await facturas.solicitud(operador, ventaId);
    if (ultima?.estado === 'rechazada') return solicitudes.cerrar(operador, ventaId);
    return ultima?.solicitudId ?? null;
  }
}
