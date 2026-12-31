import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import { NoHayQueSustituir } from '../../../dominio/errores-de-facturas.js';
import { VentaInvalida } from '../../../dominio/errores-de-ventas.js';
import type { LecturasDeDevolucionesDeVenta } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { CertificacionesDeVentas } from '../../puertos/puertos-de-certificaciones.js';
import type { OrdenesDeSustitucion } from '../../puertos/puertos-de-facturas.js';
import type { ModulosDeLaCertificacion } from '../../puertos/puertos-de-formas-con-certificador.js';
import type { ConsultasDeVentas } from '../../puertos/puertos-de-ventas.js';
import { recibosDeLaVenta } from '../../apoyo/ventas/cartera-de-venta.js';
import type { DependenciasDeCarteraDeVenta } from '../../apoyo/ventas/dependencias-de-cartera-de-venta.js';
import { RECURSO_DE_VENTAS } from '../../apoyo/ventas/dependencias-de-ventas.js';
import { exigirQuienVende } from '../../apoyo/ventas/exigir-quien-vende.js';
import { revisarMesDelImpuesto, type DependenciasDelMes } from '../../apoyo/ventas/rechazada/mes-del-impuesto.js';
import {
  soltarLaSustituta,
  tieneOtrosPapeles,
  tomarRechazada,
  type DependenciasDeRechazada,
  type OtrosPapeles,
  type VentaRechazada,
} from '../../apoyo/ventas/rechazada/rechazada-por-resolver.js';
import type { VentaDto } from '../../dto/venta.dto.js';
import { CasoDeUsoConFuncion, segunLaOperacion, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { PERMISO_TRANSCRIBIR } from './registrar-venta-con-factura.js';

export interface SustitutaExterna {
  ventaId: string;
  serie: string;
  numero: string;
  autorizacion: string;
  /** `AAAA-MM-DD`. */
  fechaDeEmision: string;
  /** Solo si en su mismo mes, ya declarado, cambia la numeración. */
  motivoDelMesDeclarado?: string | null | undefined;
}

export type DependenciasDeSustitutaExterna = DependenciasDeRechazada &
  OtrosPapeles & {
    guardia: GuardiaDeFunciones;
    auditoria: Auditoria;
    reloj: { hoy(operador: Operador): Promise<string> };
    permisosDeUsuario: PermisosDeUsuario;
    modulos: ModulosDeLaCertificacion;
    mes: DependenciasDelMes;
    consultas: ConsultasDeVentas;
    cartera: DependenciasDeCarteraDeVenta;
    devolucionesDeVenta: Pick<LecturasDeDevolucionesDeVenta, 'vigentesDeLaVenta'>;
    libro: OrdenesDeSustitucion;
    documentosDeCartera: Pick<RepositorioDeDocumentos, 'renumerarDelLibro'>;
    certificaciones: Pick<CertificacionesDeVentas, 'registrar'>;
  };

/**
 * «Registrar la sustituta hecha por fuera» (FEL-C18A): la emitida en el portal de la SAT, en otro certificador o sin
 * pasar por aquí. La venta queda como una factura transcrita; no hay segundo ingreso, cargo ni salida.
 */
export class RegistrarSustitutaExterna extends CasoDeUsoConFuncion<SustitutaExterna, VentaDto> {
  readonly requisito = segunLaOperacion('Anota la factura de una venta ya hecha: no mueve caja ni cartera.');

  constructor(private readonly dependencias: DependenciasDeSustitutaExterna) {
    super(dependencias.guardia);
  }

  protected override async antesDeAbrir(operador: Operador): Promise<void> {
    exigirQuienVende(operador);
    const asignaciones = await this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
    if (!tienePermiso(asignaciones, PERMISO_TRANSCRIBIR)) {
      throw new AccesoDenegado('Registrar una factura hecha en otro sistema exige un permiso especial.');
    }
  }

  /**
   * @throws RecursoNoEncontrado, NoHayQueSustituir, VentaCerradaSinFactura, VentaInvalida, ServicioSinCobrar,
   *   CambioDeRegimenEntreMeses, SustitutaEnCamino, PeriodoDeclarado y las de una autorización repetida.
   */
  protected async correr(operador: Operador, datos: SustitutaExterna): Promise<VentaDto> {
    const { modulos, consultas, auditoria, solicitudes, cartera, mes } = this.dependencias;
    await modulos.exigirActivos(operador);
    const venta = await this.exigirSustituible(operador, datos);
    const documentoDeLibroId = venta.certificacion.documentoDeLibroId!;
    const avisos = await revisarMesDelImpuesto(mes, operador, { ...datos, documentoDeLibroId });
    const anterior = await consultas.obtener(datos.ventaId);
    await soltarLaSustituta(this.dependencias, operador, datos.ventaId);
    const numeroDeFactura = await this.anotar(operador, datos, venta);
    await solicitudes.resolverRechazada(operador, datos.ventaId, {
      como: 'sustituida_fuera',
      sustituta: numeroDeFactura,
    });
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_VENTAS, registroId: datos.ventaId, accion: 'corregir', anterior },
      motivo: 'La SAT rechazó la factura: se registra la que la sustituye, hecha en otro sistema.',
    });
    const despues = await consultas.obtener(datos.ventaId);
    return { ...despues, avisos, recibos: await recibosDeLaVenta(cartera, datos.ventaId) };
  }

  private async exigirSustituible(operador: Operador, datos: SustitutaExterna): Promise<VentaRechazada> {
    const venta = await tomarRechazada(this.dependencias, datos.ventaId);
    const devoluciones = await this.dependencias.devolucionesDeVenta.vigentesDeLaVenta(datos.ventaId);
    if (devoluciones.length > 0 || (await tieneOtrosPapeles(this.dependencias, datos.ventaId))) {
      throw new NoHayQueSustituir();
    }
    const hoy = await this.dependencias.reloj.hoy(operador);
    if (datos.fechaDeEmision > hoy || datos.fechaDeEmision < venta.certificacion.fechaDeEmision) {
      throw new VentaInvalida('La fecha de la sustituta va desde la de la rechazada hasta hoy.');
    }
    return venta;
  }

  /** El Libro, la cartera, la certificación y la venta. @returns «serie-número». */
  private async anotar(operador: Operador, datos: SustitutaExterna, { certificacion }: VentaRechazada) {
    const { libro, documentosDeCartera, certificaciones, ventas } = this.dependencias;
    const documentoDeLibroId = certificacion.documentoDeLibroId!;
    const numeracion = await libro.sustituir(operador, {
      ...{ documentoId: documentoDeLibroId, serie: datos.serie, numero: datos.numero },
      ...{ autorizacionFel: datos.autorizacion, fechaEmision: datos.fechaDeEmision },
      motivoDelMesDeclarado: datos.motivoDelMesDeclarado,
    });
    await documentosDeCartera.renumerarDelLibro(documentoDeLibroId, numeracion);
    const certificacionId = await certificaciones.registrar({
      ...{ empresaId: operador.empresaId, autorizacion: datos.autorizacion, documentoDeLibroId },
      tipoDte: certificacion.tipoDte as 'FACT',
      ...{ ...numeracion, fechaDeEmision: datos.fechaDeEmision, nitDelEmisor: certificacion.nitDelEmisor },
    });
    const numeroDeFactura = `${numeracion.serie}-${numeracion.numero}`;
    await ventas.sustituirPorExterna(datos.ventaId, { certificacionId, numeroDeFactura });
    return numeroDeFactura;
  }
}
