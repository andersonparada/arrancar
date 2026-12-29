import type { AutorizacionConsumida } from './puertos-de-autorizaciones.js';
import type { AntecedenteDeRetencion } from '../../dominio/cobros/retencion-parecida.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  ReglaDeRetencionRecibida,
  RetencionDelClienteParaDestino,
} from '../../../core/contratos/libro-de-ventas.contratos.js';
import type { AjusteDeSaldo } from '../../dominio/ajuste-de-saldo.js';
import type { TratamientoDeAnticipos } from '../../dominio/cobros/anticipos.js';
import type { ClaseDeRecibo } from '../../dominio/cobros/clases-de-recibo.js';
import type { Cobro, CobroDeApertura, CobroNuevo, FormaDeCobro } from '../../dominio/cobros/cobro.js';
import type { RetencionPorAplicar } from '../../dominio/cobros/lineas-del-cobro.js';
import type { MedioDeCobro } from '../../dominio/cobros/medios-del-cobro.js';
import type { CobroDirectoDelRango } from './puertos-del-efectivo-directo.js';

/** El número del recibo ya tomado de la numeración activa, con el número impreso armado. */
export interface NumeroDeRecibo {
  numeracionId: string;
  numero: number;
  /** 0 si la empresa no reinicia la numeración cada año. */
  anio: number;
  numeroImpreso: string;
}

/** Qué numeración de recibos se pide: la de la clase y, en un pago en caja, la propia de esa caja si la hay. */
export interface ReciboPorNumerar {
  fecha: string;
  clase: ClaseDeRecibo;
  cajaId: string | null;
}

/** Elige la numeración activa de los recibos de esa clase y toma su siguiente número, sin huecos (§25.4). */
export interface NumeradorDeRecibos {
  /** @throws NumeracionNoDisponible, NumeracionCambiada */
  siguiente(operador: Operador, recibo: ReciboPorNumerar): Promise<NumeroDeRecibo>;
}

/** Lo que el cliente debe de los cargos de una clase (fiscales o de control), en centavos. Solo tablas de cartera (§24.8-N.3). */
export interface DeudaPorClase {
  de(clienteId: string, clase: ClaseDeRecibo): Promise<number>;
}

/** Una nota de Bancos tal como Ventas y cobros la necesita para ligarla a un cobro. */
export interface NotaParaCobrar {
  movimientoId: string;
  cuentaBancariaId: string;
  fecha: string;
  montoCentavos: number;
  numero: number | null;
  /** Es una nota de crédito suelta, vigente y marcada para Ventas y cobros. */
  ligable: boolean;
}

/** Lo que Ventas y cobros lee de las notas de Bancos (infraestructura, sin orden). */
export interface NotasDeBancos {
  /** La nota con la fila bloqueada para este caso de uso; `null` si no existe en la empresa. */
  bloquear(movimientoId: string): Promise<NotaParaCobrar | null>;
}

export interface DepositoPorRegistrar {
  /** El id que tendrá el cobro: Bancos lo guarda como el origen del movimiento, sin llave. */
  cobroId: string;
  cuentaBancariaId: string;
  fecha: string;
  montoCentavos: number;
  beneficiario: string;
  referencia: string | null;
}

/** La orden a Bancos (`bancos.registrar_nota_de_origen`), con el concepto «Cobros a clientes». */
export interface OrdenesAlBanco {
  /** @throws BancosNoDisponible si el módulo no está activo. */
  registrarDeposito(operador: Operador, deposito: DepositoPorRegistrar): Promise<{ movimientoId: string }>;
}

export interface RetencionPorInformar {
  /** Sin documento del libro, la retención es de un saldo inicial y lleva su referencia y fecha. */
  documentoId?: string | undefined;
  referenciaDeSaldoInicial?: string | undefined;
  fecha?: string | undefined;
  clienteId: string;
  regla: ReglaDeRetencionRecibida;
  baseCentavos: number;
  montoCentavos: number;
  motivo?: string | undefined;
}

/** Las órdenes a Libro de ventas que usa el cobro (retenciones del cliente). */
export interface RetencionesDelLibro {
  /** Las retenciones vigentes y sin descontar del cliente, de todos sus documentos. */
  delCliente(operador: Operador, clienteId: string): Promise<RetencionDelClienteParaDestino[]>;
  informar(operador: Operador, retencion: RetencionPorInformar): Promise<{ retencionId: string; avisos: string[] }>;
  /** La regla de las que siguen vigentes, descontadas o no; las anuladas no vienen. */
  reglasDe(operador: Operador, retencionIds: readonly string[]): Promise<Map<string, ReglaDeRetencionRecibida>>;
  /** Con `cobroId` y `fecha` nulos la retención vuelve a pendiente (al anular el cobro). */
  marcarDescontada(
    operador: Operador,
    retencion: { retencionId: string; cobroId: string | null; fecha: string | null },
  ): Promise<{ mesDeclarado: boolean }>;
}

/** Lo de la empresa que decide cómo se cobra. */
export interface EntornoDelCobro {
  cajaEncendida(): Promise<boolean>;
  bancosActivo(operador: Operador): Promise<boolean>;
  /** Si el régimen del mes es el general (dato de Libro de compras); sin ese módulo, `false`. */
  regimenGeneral(operador: Operador, fecha: string): Promise<boolean>;
  /** Si la empresa está inscrita en IVA: solo a ella se le habla de factura. */
  inscrita(operador: Operador): Promise<boolean>;
}

export interface ConfiguracionDeCobros {
  topeDelDirectoCentavos(operador: Operador): Promise<number>;
  tratamientoDeAnticipos(operador: Operador): Promise<TratamientoDeAnticipos>;
  /** Qué hacer con un cobro fechado antes del día en que se reabrió el saldo que paga. */
  anteUnaReapertura(operador: Operador): Promise<'avisar' | 'bloquear'>;
}

export interface AutorizacionPorConsumir {
  autorizacionId: string;
  accion: string;
  hash: string;
}

/** El cobro directo tal como quedó anotado al crearse: quién autorizó que pasara del tope. */
export interface CreacionDeCobroDirecto {
  /** Falso en los cobros anteriores a que se anotara. */
  anotada: boolean;
  autorizacion: { autorizadoPor: string | null; autoaprobada: boolean } | null;
}

export interface RastroDeCreacionDeCobros {
  /** Nulo si el cobro no se creó desde «Cobrar». */
  creacionDe(cobroId: string): Promise<CreacionDeCobroDirecto | null>;
}

/** La autorización de una segunda persona (`autorizaciones_de_caja`, §4.8): se usa una sola vez. */
export interface AutorizacionesDeOperacion {
  /** Quién autorizó, si existía, era de esta operación y de quien la pide, no había vencido y no se había usado. */
  consumir(operador: Operador, autorizacion: AutorizacionPorConsumir): Promise<AutorizacionConsumida | null>;
}

export interface NuevaAplicacionDeCobro {
  cargoId: string;
  montoCentavos: number;
  /** La del cobro o, si es posterior, el día en que entró el cargo. */
  fecha: string;
}

export interface RepositorioDeCobros {
  agregar(cobro: CobroNuevo | CobroDeApertura): Promise<void>;
  agregarAplicaciones(cobro: Pick<Cobro, 'id' | 'clienteId'>, lineas: readonly NuevaAplicacionDeCobro[]): Promise<void>;
  agregarRetenciones(
    cobro: Pick<Cobro, 'id' | 'clienteId'>,
    retenciones: readonly RetencionPorAplicar[],
  ): Promise<void>;
  /**
   * Fija en el recibo su reserva de intereses. Se llama al final del registro, con las aplicaciones, las retenciones y las
   * diferencias ya guardadas, y en la misma transacción: todas cambian lo que queda pendiente.
   */
  fijarReserva(cobroId: string): Promise<void>;
  /** Las retenciones cuya última aplicación (vigente o no) fue en este cargo. */
  retencionesDelCargo(cargoId: string): Promise<string[]>;
  /** El saldo inicial de la última aplicación de cada retención del cliente. */
  antecedentesDeRetenciones(clienteId: string): Promise<AntecedenteDeRetencion[]>;
  /** Hay otro cobro vigente que ya ligó esa nota de Bancos. */
  notaLigada(movimientoId: string): Promise<boolean>;
  /** Hay otro cobro con ese recibo de anticipo. */
  dteDeAnticipoUsado(autorizacionFel: string): Promise<boolean>;
  /**
   * Deja a un solo caso de uso a la vez con esa clave hasta que termine su transacción y devuelve el cobro que ya la
   * usó, si lo hay.
   */
  reservarClave(clave: string): Promise<{ id: string; hashDelContenido: string } | null>;
  /** Los cobros cuyo depósito, nota o rechazo es ese movimiento de Bancos, de cualquier estado. */
  delMovimiento(movimientoId: string): Promise<CobroDeUnMovimiento[]>;
}

export interface CobroDeUnMovimiento {
  id: string;
  numeroImpreso: string | null;
  estado: Cobro['estado'];
}

/** Un cobro con lo que se calcula al leerlo: nunca se guarda. */
export interface FilaDeCobro {
  cobro: Cobro;
  clienteNombre: string;
  registradoPor: string | null;
  aplicadoCentavos: number;
  retenidoCentavos: number;
  /** Lo devuelto al cliente de lo que quedaba a favor. */
  devueltoCentavos: number;
  /** Lo cobrado que no se aplicó a ningún cargo ni se devolvió. */
  saldoAFavorCentavos: number;
  /** Los nombres que el recibo llevaba al emitirse; la reimpresión no usa los de hoy. */
  comoSeEntrego?: { clienteNombre: string; recibidoPor: string | null };
}

/** Lo que un cobro bajó de un cargo: lo pagado, lo retenido o lo perdonado. */
export interface LineaLeida {
  id: string;
  cargoId: string;
  documento: string;
  /** El tipo de documento de la cartera (DTE); lo imprime el recibo («Ampara el pago de…», §25.6). */
  tipo: string;
  /** La autorización FEL del documento de Libro de ventas; `null` si no es un documento fiscal. */
  autorizacionFel: string | null;
  montoCentavos: number;
  vigente: boolean;
}

export interface AplicacionLeida extends LineaLeida {
  /** Se registró junto con el cobro y salió en su recibo; lo aplicado, cruzado o trasladado después, no. */
  nacioConElCobro: boolean;
}

export interface RetencionLeida extends LineaLeida {
  retencionRecibidaId: string;
  /** La regla de Libro de ventas (IVA o ISR). */
  regla: string;
  /** El número de la constancia que el cliente ya entregó; nulo si no la hay. */
  constancia: string | null;
}

/** De qué ventas viene lo que abonó un cobro directo: quién vendió y si fue venta formal o de control. */
export interface OrigenDeVentaDelCobro {
  vendedores: string[];
  clases: Array<'formal' | 'control'>;
  /** Cuánto de lo abonado hoy es de cada clase. */
  aplicadoCentavos: Record<'formal' | 'control', number>;
  /** La clase del recibo: a ella va lo que no está aplicado a una venta de una clase. */
  claseDelRecibo: 'formal' | 'control';
}

export interface FiltroDeCobros {
  clienteId?: string | undefined;
  forma?: FormaDeCobro | undefined;
  medio?: MedioDeCobro | undefined;
  estado?: 'vigente' | 'anulado' | 'rechazado' | undefined;
  /** `AAAA-MM-DD`. */
  desde?: string | undefined;
  hasta?: string | undefined;
}

export interface PaginacionDeCobros {
  pagina: number;
  limite: number;
}

export interface ConsultasDeCobros {
  listar(filtro: FiltroDeCobros, paginacion: PaginacionDeCobros): Promise<{ filas: FilaDeCobro[]; total: number }>;
  buscar(id: string): Promise<FilaDeCobro | null>;
  /** El nombre del cliente de la cuenta; `null` si no existe. */
  nombreDelCliente(clienteId: string): Promise<string | null>;
  aplicacionesDe(cobroId: string): Promise<AplicacionLeida[]>;
  retencionesDe(cobroId: string): Promise<RetencionLeida[]>;
  /** Las diferencias menores nacidas de ese cobro, también las anuladas. */
  ajustesDe(cobroId: string): Promise<AjusteDeSaldo[]>;
  /** Lo que se perdonó al registrar el cobro, con su documento original, aunque después se anulara o trasladara. */
  diferenciasDe(cobroId: string): Promise<LineaLeida[]>;
  /** Los cobros directos vigentes del rango (§24.8-E, reporte «Cobrado sin caja ni banco»). */
  directosDelRango(rango: { desde: string; hasta: string }): Promise<CobroDirectoDelRango[]>;
  /** Por cobro: quién vendió y la clase de las ventas que abonó. Los cobros sin ventas no aparecen. */
  origenDeVentaDe(cobroIds: readonly string[]): Promise<Map<string, OrigenDeVentaDelCobro>>;
}

/** Las clases de las formas de venta activas de la empresa: de ellas sale la clase que se propone para un anticipo. */
export interface ClasesDeFormasActivas {
  clases(): Promise<Array<'formal' | 'control'>>;
}
