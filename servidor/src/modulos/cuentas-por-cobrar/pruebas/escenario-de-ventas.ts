import { AjustesVigentesEnMemoria } from './dobles-de-conteos.js';
import { TurnosEnMemoria } from './dobles-de-cajas.js';
import { CatalogoEnMemoria, MovimientosEnMemoria, PartidasEnMemoria } from './dobles-de-movimientos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { randomUUID } from 'node:crypto';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  PublicadorEventosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { AnularVenta } from '../aplicacion/casos-uso/ventas/anular-venta.js';
import { RegistrarVenta } from '../aplicacion/casos-uso/ventas/registrar-venta.js';
import type { SolicitudDeVenta } from '../aplicacion/dto/venta.dto.js';
import type { ProductoParaVender } from '../dominio/calculo-de-lineas.js';
import { Caja } from '../dominio/caja.js';
import { FormaDeVenta } from '../dominio/forma-de-venta.js';
import { MedioDePago } from '../dominio/medio-de-pago.js';
import { AutorizacionesDeCajaEnMemoria, AutorizantesEnMemoria, PermisosEnMemoria } from './dobles-de-autorizaciones.js';
import { carteraDeVentaEnMemoria, VentasEnCarteraEnMemoria } from './dobles-de-cartera-de-venta.js';
import { AccesosACajasEnMemoria, CajasEnMemoria } from './dobles-de-cajas.js';
import { FormasEnMemoria } from './dobles-de-formas.js';
import { NumeracionesEnMemoria } from './dobles-de-numeraciones.js';
import {
  ControlesEnMemoria,
  NumeracionesParaVenderEnMemoria,
  ParaVenderEnMemoria,
  ReinicioAnualEnMemoria,
  VentasEnMemoria,
} from './dobles-de-ventas.js';
import { InventariosEnMemoria, ReclasificacionEnMemoria } from './dobles-de-descarga.js';
import { CargaInicialEnMemoria } from './dobles-de-saldos.js';
import { guardiaDePrueba } from '../aplicacion/funciones/dobles-de-funciones.soporte.js';

export const P = 'cuentas-por-cobrar';
export const PERMISOS_DEL_VENDEDOR = [`${P}.ventas.crear`, `${P}.ventas.vender-control`];

const SIN_ANULACION_DIRECTA = {
  quienesVendieronOCobraron: async () => [],
  recibosDeLosPagos: async () => new Map(),
  anotarEnRecibos: async () => {},
};

/** Una empresa de prueba con una caja con turno, una forma, un servicio de Q50 y el efectivo, y los casos de uso armados. */
/** Lo que solo usa la anulación de una venta sin caja. */
const SIN_CAJA = {
  anulacionDirecta: SIN_ANULACION_DIRECTA,
  dinero: { saldosAl: async () => ({ efectivoCentavos: 0, chequesCentavos: 0 }) },
};

export class EscenarioDeVentasEnMemoria {
  readonly operador = operadorDePrueba();
  readonly empresa = Identificador.desde<'Empresa'>(this.operador.empresaId);
  readonly unidad = new UnidadDeTrabajoEnMemoria();
  readonly auditoria = new AuditoriaEnMemoria();
  readonly publicador = new PublicadorEventosEnMemoria();
  readonly reloj = new RelojFijo('2026-11-20');
  readonly cajas = new CajasEnMemoria();
  readonly formas = new FormasEnMemoria(new NumeracionesEnMemoria());
  readonly ventas = new VentasEnMemoria();
  readonly paraVender = new ParaVenderEnMemoria();
  readonly numeracion = { id: randomUUID(), prefijo: 'CV' };
  readonly numeraciones = new NumeracionesParaVenderEnMemoria([this.numeracion]);
  readonly autorizaciones = new AutorizacionesDeCajaEnMemoria();
  readonly permisos = new PermisosEnMemoria();
  readonly accesos = new AccesosACajasEnMemoria();
  readonly autorizantes = new AutorizantesEnMemoria();
  readonly avisados: string[] = [];
  readonly ahora = () => new Date('2026-11-20T15:30:00Z');
  readonly avisos = {
    avisarPorAnular: async (_operador: Operador, ventaId: string) => void this.avisados.push(ventaId),
  };
  readonly inventarios = new InventariosEnMemoria();
  readonly reclasificacion = new ReclasificacionEnMemoria();
  readonly carteraDeVentas = new VentasEnCarteraEnMemoria();
  readonly turnos = new TurnosEnMemoria();
  readonly partidas = new PartidasEnMemoria();
  readonly movimientos = new MovimientosEnMemoria();
  /** Lo que solo usa anular una venta, para devolver dinero desde el turno de hoy. */
  readonly devolucion = {
    turnos: this.turnos,
    consultasDeTurnos: this.turnos,
    partidas: this.partidas,
    movimientos: this.movimientos,
    catalogo: new CatalogoEnMemoria(),
  };
  readonly cargaInicial = new CargaInicialEnMemoria();
  readonly vecinos = {
    reclasificacion: this.reclasificacion,
    cargaInicial: this.cargaInicial,
    autorizantes: this.autorizantes,
    accesos: this.accesos,
    avisos: this.avisos,
    ordenes: this.inventarios,
    inventarios: this.inventarios,
    modulos: { exigirActivos: async () => undefined },
  };
  readonly controles = new ControlesEnMemoria();
  readonly reinicio = new ReinicioAnualEnMemoria();
  readonly correlativos = new CorrelativosEnMemoria();
  readonly registrar: RegistrarVenta;
  readonly anular: AnularVenta;
  cajaId = '';
  formaId = '';
  servicioId = randomUUID();
  efectivoId = '';

  constructor() {
    const dependencias = {
      guardia: guardiaDePrueba(this.unidad),
      auditoria: this.auditoria,
      publicadorDeEventos: this.publicador,
      reloj: this.reloj,
      ahora: this.ahora,
      correlativos: this.correlativos,
      reinicioAnual: this.reinicio,
      permisosDeUsuario: this.permisos,
      controles: this.controles,
      cajas: this.cajas,
      formas: this.formas,
      ventas: this.ventas,
      consultas: this.ventas,
      paraVender: this.paraVender,
      numeraciones: this.numeraciones,
      autorizaciones: this.autorizaciones,
      ...{ cartera: carteraDeVentaEnMemoria(this.carteraDeVentas), ajustesDeConteo: new AjustesVigentesEnMemoria() },
      ...this.vecinos,
    };
    this.registrar = new RegistrarVenta(dependencias);
    this.anular = new AnularVenta({ ...dependencias, ...this.devolucion, ...SIN_CAJA });
    this.permisos.darPermisos(this.operador.usuarioId, PERMISOS_DEL_VENDEDOR);
  }

  /** Crea la caja, la forma, el servicio y el efectivo que casi todas las pruebas usan. */
  async preparar(): Promise<this> {
    const caja = Caja.crear(this.empresa, { nombre: 'Caja', localidadId: null, bodegaId: null, activa: true });
    await this.cajas.agregar(caja);
    this.cajaId = caja.id.valor;
    await this.crearForma();
    this.catalogar(this.producto(this.servicioId, 5000));
    this.crearEfectivo();
    return this;
  }

  private async crearForma(): Promise<void> {
    const forma = FormaDeVenta.crear(this.empresa, {
      nombre: 'Mostrador',
      activa: true,
      tituloDelComprobante: 'Comprobante de venta',
      plantilla: 'ticket_80',
      admiteCredito: false,
      aplicaATodasLasCajas: true,
      aplicaATodosLosUsuarios: true,
      cajas: [],
      usuarios: [],
    });
    await this.formas.agregar(forma);
    this.formaId = forma.id.valor;
  }

  private crearEfectivo(): void {
    const efectivo = MedioDePago.crear(
      this.empresa,
      { nombre: 'Efectivo', esEfectivo: true, pideReferencia: false, activo: true },
      'efectivo',
    ).instantanea();
    this.efectivoId = efectivo.id.valor;
    this.paraVender.medios.set(efectivo.id.valor, efectivo);
  }

  producto(id: string, precioEnCentavos: number, cambios: Partial<ProductoParaVender> = {}): ProductoParaVender {
    return {
      id,
      nombre: `Producto ${id.slice(0, 4)}`,
      tipo: 'servicio',
      descarga: 'ninguna',
      articuloId: null,
      precioEnCentavos,
      claseFiscal: 'gravada',
      conceptoDeIngresoId: null,
      activo: true,
      componentes: [],
      ...cambios,
    };
  }

  catalogar(producto: ProductoParaVender): void {
    this.paraVender.catalogo.set(producto.id, producto);
  }

  /** Una venta de un servicio de Q50 en efectivo; cada prueba cambia solo lo suyo. */
  solicitud(cambios: Partial<SolicitudDeVenta> = {}): SolicitudDeVenta {
    return {
      cajaId: this.cajaId,
      formaId: this.formaId,
      claveDeIdempotencia: randomUUID(),
      clienteId: null,
      lineas: [{ productoId: this.servicioId, cantidad: '1', descuento: null }],
      pagos: [{ medioId: this.efectivoId, monto: '50.00', recibido: null, referencia: null, bancoDelCheque: null }],
      motivoDeControl: null,
      motivoDeControlTexto: null,
      fecha: null,
      motivoDeRetrofecha: null,
      autorizacionDeDescuentoId: null,
      autorizacionDeRetrofechaId: null,
      autorizacionDeCobroDirectoId: null,
      ...cambios,
    };
  }

  /** Le da permisos al operador, además de los de vender. */
  darPermisos(...permisos: string[]): void {
    this.permisos.darPermisos(this.operador.usuarioId, [...PERMISOS_DEL_VENDEDOR, ...permisos]);
  }
}
