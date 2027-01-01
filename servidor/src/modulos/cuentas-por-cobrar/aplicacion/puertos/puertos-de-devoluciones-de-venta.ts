import type { FilaYaDevuelta } from '../../dominio/iva-de-la-devolucion.js';
import type { LineaVendida } from '../../dominio/devolucion-de-venta.js';
import type { DestinoDeLoHecho } from '../../dominio/insumos-de-devolucion.js';
import type { BajasDeLaDeuda } from '../../dominio/venta-por-devolver.js';
import type { DevolucionDeVentaDto } from '../dto/devolucion-de-venta.dto.js';

/** La venta con su fila bloqueada: nadie la anula ni la devuelve a la vez. */
export interface VentaPorDevolver {
  id: string;
  clase: 'formal' | 'control';
  estado: 'vigente' | 'anulada';
  estadoFiscal: string;
  entregada: boolean;
  cajaId: string;
  claseDeCaja: 'con_turno' | 'directa';
  fecha: string;
  totalCentavos: number;
  clienteId: string | null;
  nombreDelCliente: string;
  cargoId: string | null;
  numeroImpreso: string | null;
  inscrita: boolean;
  regimenIva: string | null;
  condicion: 'contado' | 'credito' | 'mixto';
  certificacionId: string | null;
}

export interface DevolucionDeVentaNueva {
  id: string;
  empresaId: string;
  ventaId: string;
  cajaId: string;
  claseDeCaja: VentaPorDevolver['claseDeCaja'];
  turnoId: string | null;
  numero: number;
  anioDeNumero: number;
  fecha: string;
  clase: VentaPorDevolver['clase'];
  claveDeIdempotencia: string;
  hashDelContenido: string;
  total: string;
  aLaDeuda: string;
  entregado: string;
  aFavor: string;
  medioId: string | null;
  /** Si salió por Bancos, cómo. */
  devueltoCon: 'cheque' | 'nota_de_debito' | null;
  referencia: string | null;
  recibidoPor: string | null;
  motivo: string;
  certificacionId: string | null;
  porRegularizar?: boolean;
  /** La parte de `aFavor` que conserva la marca de una devolución fuera de plazo. */
  saldoHeredado?: string;
  autorizacionId: string | null;
}

export interface LineaDeDevolucionNueva {
  id: string;
  empresaId: string;
  devolucionId: string;
  ventaId: string;
  cajaId: string;
  claseDeCaja: VentaPorDevolver['claseDeCaja'];
  lineaDeVentaId: string;
  cantidad: string;
  monto: string;
  ivaRebajado: string | null;
  movimientoDeSalidaId: string | null;
  documentoDeInventarioId: string | null;
  costoAlRegistrar: string | null;
  destinoDeReceta: DestinoDeLoHecho | null;
}

/** Un ingrediente que regresó al devolver algo hecho al momento. Su id es el origen de su documento. */
export interface InsumoDevueltoNuevo {
  id: string;
  empresaId: string;
  lineaDeDevolucionId: string;
  ventaId: string;
  cajaId: string;
  claseDeCaja: VentaPorDevolver['claseDeCaja'];
  movimientoDeSalidaId: string;
  cantidadBase: string;
  documentoDeInventarioId: string;
  costoAlRegistrar: string;
}

/** Una devolución vigente, lo que basta para nombrarla y sumar lo devuelto. */
export interface DevolucionVigente {
  id: string;
  numero: number;
  anioDeNumero: number;
  totalCentavos: number;
}

export interface LecturasDeDevolucionesDeVenta {
  vigentesDeLaVenta(ventaId: string): Promise<DevolucionVigente[]>;
}

export interface RepositorioDeDevolucionesDeVenta extends LecturasDeDevolucionesDeVenta {
  /** Lo que un abono ya bajó de un cargo. */
  aplicadoAlCargo(abonoId: string, cargoId: string): Promise<number>;
  bloquearVenta(ventaId: string): Promise<VentaPorDevolver | null>;
  /** La venta sin bloquear, para mostrarla. */
  leerVenta(ventaId: string): Promise<VentaPorDevolver | null>;
  /** Las líneas con lo ya devuelto y lo que salió del kardex por cada una. */
  lineasVendidas(ventaId: string): Promise<LineaVendida[]>;
  bajasDeLaDeuda(cargoId: string): Promise<BajasDeLaDeuda>;
  porClave(claveDeIdempotencia: string): Promise<{ id: string; hashDelContenido: string } | null>;
  agregar(devolucion: DevolucionDeVentaNueva): Promise<void>;
  /** Las filas de las devoluciones vigentes de la venta, con el IVA que cada una rebajó. */
  filasYaDevueltas(ventaId: string): Promise<FilaYaDevuelta[]>;
  agregarLineas(lineas: LineaDeDevolucionNueva[]): Promise<void>;
  agregarInsumos(insumos: InsumoDevueltoNuevo[]): Promise<void>;
  buscar(id: string): Promise<DevolucionDeVentaDto | null>;
  deLaVenta(ventaId: string): Promise<DevolucionDeVentaDto[]>;
}
