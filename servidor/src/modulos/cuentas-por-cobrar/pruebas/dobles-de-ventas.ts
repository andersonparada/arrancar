import type { MenusDelDia } from '../dominio/precio-del-menu.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { PoliticaDeReinicioAnual } from '../../core/compartido/aplicacion/correlativos.js';
import type { VentaDto } from '../aplicacion/dto/venta.dto.js';
import type { ConfiguracionDeControles } from '../aplicacion/puertos/puertos-de-controles.js';
import type {
  ClienteParaVender,
  ConsultasDeVentas,
  ConsultasParaVender,
  FotoFiscalDeLaEmpresa,
  DatosDeAnulacion,
  FuncionesDeLaEmpresa,
  NumeracionElegida,
  NumeracionesParaVender,
  RepositorioDeVentas,
  VentaConClave,
  VentaParaAnular,
  VentaParaGuardar,
} from '../aplicacion/puertos/puertos-de-ventas.js';
import type { PagoPorAnular } from '../dominio/anulacion-de-venta.js';
import type { ProductoParaVender } from '../dominio/calculo-de-lineas.js';
import type { ControlesDeVentas } from '../dominio/controles-de-ventas.js';
import type { PropiedadesDeMedioDePago } from '../dominio/medio-de-pago.js';
import { aDto } from './venta-en-memoria.js';

const entregaYRegimen = ({ entrega, fechaDeEntrega, regimenIva, regimenIsr }: VentaParaGuardar) => ({
  esPedido: entrega === 'pendiente',
  fechaDeEntrega,
  regimenIva,
  regimenIsr,
});

const descargasDe = (venta: VentaParaGuardar) => ({
  hechas: venta.lineas.filter((l) => l.estadoDeDescarga === 'hecha').length,
  pendientes: venta.lineas.filter((l) => l.estadoDeDescarga === 'pendiente').length,
});

/** Las ventas guardadas en memoria; la clave de idempotencia repetida no se guarda, como hace la base de datos. */
export class VentasEnMemoria implements RepositorioDeVentas, ConsultasDeVentas {
  readonly guardadas: VentaParaGuardar[] = [];
  readonly anuladas = new Map<string, DatosDeAnulacion>();
  /** Lo que `bloquearParaAnular` responde de una venta; cada prueba lo ajusta. */
  paraAnular: Partial<VentaParaAnular> = {};
  regularizadas = new Set<string>();
  /** Si hay una, otra transacción ya guardó la clave: `agregar` responde que no guardó nada y deja esa venta. */
  ganadora: VentaParaGuardar | null = null;

  async buscarPorClave(clave: {
    cajaId: string;
    vendidaPor: string;
    claveDeIdempotencia: string;
  }): Promise<VentaConClave | null> {
    const venta = this.guardadas.find(
      (v) =>
        v.cajaId === clave.cajaId &&
        v.vendidaPor === clave.vendidaPor &&
        v.claveDeIdempotencia === clave.claveDeIdempotencia,
    );
    return venta ? { id: venta.id, hashDelContenido: venta.hashDelContenido } : null;
  }

  async agregar(venta: VentaParaGuardar): Promise<boolean> {
    if (this.ganadora) {
      this.guardadas.push(this.ganadora);
      return false;
    }
    this.guardadas.push(venta);
    return true;
  }

  async bloquearParaAnular(ventaId: string): Promise<VentaParaAnular | null> {
    const venta = this.guardadas.find((v) => v.id === ventaId);
    if (!venta) return null;
    return {
      id: venta.id,
      clase: 'control',
      estado: this.anuladas.has(ventaId) ? 'anulada' : 'vigente',
      condicion: 'contado',
      clienteId: venta.clienteId,
      cargoId: null,
      cajaId: venta.cajaId,
      claseDeCaja: venta.claseDeCaja,
      fecha: venta.fecha,
      total: venta.total,
      vendidaPor: venta.vendidaPor,
      estadoDelTurno: venta.turnoId ? 'abierto' : null,
      ...entregaYRegimen(venta),
      documentoDeInventarioId: venta.documentoDeInventarioId,
      descargas: descargasDe(venta),
      salidasPosteriores: [],
      ...this.paraAnular,
    } as VentaParaAnular;
  }

  /** Los pagos vigentes por anular; cada prueba los pone. */
  pagos: PagoPorAnular[] = [];

  async pagosPorAnular(): Promise<PagoPorAnular[]> {
    return this.pagos;
  }

  async anular(ventaId: string, datos: DatosDeAnulacion): Promise<void> {
    this.anuladas.set(ventaId, datos);
  }

  async cerrarDescargas(ventaId: string, { revertirLoHecho }: { revertirLoHecho: boolean }): Promise<void> {
    const venta = this.guardadas.find((v) => v.id === ventaId)!;
    for (const linea of venta.lineas) {
      if (linea.estadoDeDescarga === 'hecha' && revertirLoHecho) linea.estadoDeDescarga = 'revertida';
      if (linea.estadoDeDescarga === 'pendiente') linea.estadoDeDescarga = 'no_aplica';
    }
  }

  async estaRegularizada(ventaId: string): Promise<boolean> {
    return this.regularizadas.has(ventaId);
  }

  async obtener(ventaId: string): Promise<VentaDto> {
    const venta = this.guardadas.find((v) => v.id === ventaId);
    if (!venta) throw new RecursoNoEncontrado('La venta');
    return aDto(venta, this.anuladas.get(ventaId) ?? null);
  }
}

/** Lo que una venta lee del resto del módulo, con valores que cada prueba cambia. */
export class ParaVenderEnMemoria implements ConsultasParaVender {
  funcionesDeLaEmpresa: FuncionesDeLaEmpresa | null = {
    caja: true,
    credito: true,
    cartera: true,
    controlDeExistencias: false,
  };
  inventarios = false;
  bancos = false;
  /** El tope de cobro directo en centavos; 0 es el predeterminado. */
  topeDirecto = 0;
  turno: string | null = crypto.randomUUID();
  inscrita = false;
  readonly catalogo = new Map<string, ProductoParaVender>();
  readonly medios = new Map<string, PropiedadesDeMedioDePago>();
  readonly clientes = new Map<string, ClienteParaVender>();

  async funciones(): Promise<FuncionesDeLaEmpresa | null> {
    return this.funcionesDeLaEmpresa;
  }

  async inventariosContratados(): Promise<boolean> {
    return this.inventarios;
  }

  async bancosContratados(): Promise<boolean> {
    return this.bancos;
  }

  async topeDeCobroDirectoEnCentavos(): Promise<number> {
    return this.topeDirecto;
  }

  pedidos = true;

  async pedidosHabilitados(): Promise<boolean> {
    return this.pedidos;
  }

  async turnoAbierto(): Promise<string | null> {
    return this.turno;
  }

  async productos(ids: readonly string[]): Promise<ProductoParaVender[]> {
    return ids.flatMap((id) => this.catalogo.get(id) ?? []);
  }

  menusDelDia: MenusDelDia = new Map();

  async menus(): Promise<MenusDelDia> {
    return this.menusDelDia;
  }

  async mediosDePago(ids: readonly string[]): Promise<PropiedadesDeMedioDePago[]> {
    return ids.flatMap((id) => this.medios.get(id) ?? []);
  }

  async estaInscrita(): Promise<boolean> {
    return this.inscrita;
  }

  fiscal: FotoFiscalDeLaEmpresa = { nit: '1234567', nombre: 'Empresa de prueba', regimenIva: null, regimenIsr: null };

  async fotoFiscalDeLaEmpresa(): Promise<FotoFiscalDeLaEmpresa> {
    return this.fiscal;
  }

  async cliente(clienteId: string): Promise<ClienteParaVender | null> {
    return this.clientes.get(clienteId) ?? null;
  }
}

/** Devuelve las numeraciones que se le den, una por llamada; la última se repite. */
export class NumeracionesParaVenderEnMemoria implements NumeracionesParaVender {
  llamadas = 0;

  constructor(public respuestas: (NumeracionElegida | null)[]) {}

  async elegir(): Promise<NumeracionElegida | null> {
    const respuesta = this.respuestas[Math.min(this.llamadas, this.respuestas.length - 1)] ?? null;
    this.llamadas += 1;
    return respuesta;
  }
}

/** Controles de la empresa fijos para la prueba. */
export class ControlesEnMemoria implements ConfiguracionDeControles {
  controles: ControlesDeVentas = {
    topeDeDescuentoSinPermiso: 10,
    topeMaximoDeDescuento: 50,
    topeDeGasto: '0.00',
    minutosDeBloqueo: 5,
    sinExistencia: 'descarga_pendiente',
    loteVencido: 'bloquear',
    alExcederElLimiteDeCredito: 'pedir_permiso',
    arqueoCiego: 'segun_usuarios',
    toleranciaDeCierre: '0.00',
  };

  async de(_operador: Pick<Operador, 'cuentaId' | 'empresaId'>): Promise<ControlesDeVentas> {
    return this.controles;
  }

  async guardar(_operador: Operador, controles: ControlesDeVentas): Promise<void> {
    this.controles = controles;
  }
}

export class ReinicioAnualEnMemoria implements PoliticaDeReinicioAnual {
  constructor(public reinicia = false) {}

  async aplica(): Promise<boolean> {
    return this.reinicia;
  }
}
