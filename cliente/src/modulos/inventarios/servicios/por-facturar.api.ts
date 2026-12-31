import { clienteHttp, type ArchivoDescargado, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { Documento } from './documentos.api';

export type SituacionDeLaEntrada =
  'falta_el_precio' | 'por_facturar' | 'facturada' | 'dada_de_baja' | 'devuelta' | 'anulada';

export type ClaseDeBaja = 'bonificacion' | 'regalo' | 'deuda_perdonada';

/** Lo que de cada artículo de una entrada ya entró a la bodega y sigue (o no) sin factura. */
export interface PendientePorFacturar {
  movimientoId: string;
  articuloId: string;
  cantidad: string;
  porFacturar: string;
  unidadEscritaId: string | null;
  origenDelCosto: 'escrito' | 'orden' | 'ultima_compra' | 'promedio';
}

export interface RenglonSinPrecio {
  orden: number;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  cantidad: string;
  unidadBaseNombre: string;
  cantidadEscrita: string;
  unidadEscritaSimbolo: string;
  montoEscrito: string | null;
  precioConIva: boolean;
  combustibleId: string | null;
  galones: string | null;
}

export interface LigaDeLaEntrada {
  ligaId: string;
  documentoDeCompraId: string;
  fecha: string;
  movimientoId: string;
  cantidad: string;
  costoFacturado: string | null;
}

export interface BajaDeLaEntrada {
  bajaId: string;
  movimientoId: string;
  cantidad: string;
  claseDeBaja: ClaseDeBaja;
  motivo: string;
  soporte: string;
  fecha: string;
  monto: string | null;
}

export interface DevolucionDeLaEntrada {
  documentoId: string;
  numero: number;
  fecha: string;
  motivo: string | null;
  seLaLlevo: string | null;
}

export interface EntradaPorFacturar extends Documento {
  proveedorId: string;
  proveedorNombre: string;
  numeroDeVale: string | null;
  tieneFoto: boolean;
  fotoRepetida: boolean;
  anotadaEl: string;
  mismaPersona: boolean;
  situacion: SituacionDeLaEntrada;
  ivaEstimado: string | null;
  porFacturar: PendientePorFacturar[];
  sinPrecio: RenglonSinPrecio[];
  ligas: LigaDeLaEntrada[];
  bajas: BajaDeLaEntrada[];
  devoluciones: DevolucionDeLaEntrada[];
}

export interface OpcionesParaAnotar {
  proveedores: { id: string; nombre: string }[];
  combustibles: { id: string; nombre: string }[];
}

export interface PrecioDelVale {
  monto: string;
  precioConIva: boolean;
  combustible: { combustibleId: string; galones: string } | null;
}

export interface DatosDeMeLlego {
  fecha: string;
  bodegaId: string;
  proveedorId: string;
  numeroDeVale: string | null;
  recibidoPor: string | null;
  observaciones: string | null;
  claveDeIdempotencia: string;
  renglones: {
    articuloId: string;
    loteId: string | null;
    loteNuevo: { codigo: string; fechaDeVencimiento: string | null; fechaDeFabricacion: null } | null;
    cantidad: string;
    unidadId: string | null;
    precio: PrecioDelVale | null;
  }[];
}

export interface DatosDeDevolucionSinFactura {
  fecha: string;
  motivo: string;
  seLaLlevo: string;
  claveDeIdempotencia: string;
  renglones: { movimientoDeEntradaId: string; cantidad: string; unidadId: string | null }[];
}

export interface DatosDeBaja {
  fecha: string;
  claseDeBaja: ClaseDeBaja;
  motivo: string;
  soporte: string;
  claveDeIdempotencia: string;
  renglones: { movimientoDeEntradaId: string; cantidad: string; unidadId: string | null }[];
}

export interface DatosDeLiga {
  claveDeIdempotencia: string;
  documentoDeCompraId: string;
  motivoDeLaDiferencia: string | null;
  lineas: {
    lineaId: string;
    cantidadFacturada: string;
    entradas: { movimientoId: string }[];
  }[];
}

export interface ResultadoDeLiga {
  ligaId: string | null;
  fecha: string;
  renglones: { movimientoId: string; cantidad: string; costoRecibido: string; costoFacturado: string }[];
  ajuste: { enBodega: string; yaSalido: string };
  avisos: string[];
}

export interface EntradasParaLigar {
  documentoDeCompraId: string;
  proveedorId: string;
  entradas: EntradaPorFacturar[];
}

export interface SalidaSinFactura {
  documento: 'factura_especial' | 'recibo';
  pideConstanciaDeNegativa: boolean;
  avisos: string[];
}

const RUTA = '/inventarios/entradas-por-facturar';

export class ApiPorFacturar {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<EntradaPorFacturar[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<EntradaPorFacturar>(`${RUTA}/${id}`);
  }

  proveedoresPorLigar() {
    return this.http.obtener<string[]>(`${RUTA}/proveedores-por-ligar`);
  }

  opciones() {
    return this.http.obtener<OpcionesParaAnotar>(`${RUTA}/opciones`);
  }

  anotar(datos: DatosDeMeLlego) {
    return this.http.crear<EntradaPorFacturar>(RUTA, datos);
  }

  completarPrecio(id: string, precios: (PrecioDelVale & { orden: number })[]) {
    return this.http.reemplazar<EntradaPorFacturar>(`${RUTA}/${id}/precio`, { precios });
  }

  devolver(id: string, datos: DatosDeDevolucionSinFactura) {
    return this.http.crear<Documento>(`${RUTA}/${id}/devoluciones`, datos);
  }

  subirFoto(id: string, archivo: File, motivo?: string) {
    return this.http.subir<EntradaPorFacturar>(`${RUTA}/${id}/foto`, archivo, { motivo });
  }

  foto(id: string): Promise<ArchivoDescargado> {
    return this.http.descargar(`${RUTA}/${id}/foto`);
  }

  anular(id: string, motivo: string) {
    return this.http.crear(`${RUTA}/${id}/anular`, { motivo });
  }

  anularDevolucion(id: string, motivo: string) {
    return this.http.crear(`/inventarios/devoluciones-por-facturar/${id}/anular`, { motivo });
  }

  paraLigar(documentoDeCompraId: string) {
    return this.http.obtener<EntradasParaLigar>(`${RUTA}/para-ligar`, { documentoDeCompraId });
  }

  /** Con `ensayo` el servidor calcula la liga y no guarda nada. */
  ligar(datos: DatosDeLiga, ensayo: boolean) {
    return this.http.crear<ResultadoDeLiga>(`${RUTA}/ligas?ensayo=${ensayo}`, datos);
  }

  desligar(ligaId: string, motivo: string) {
    return this.http.crear(`${RUTA}/ligas/${ligaId}/anular`, { motivo });
  }

  darDeBaja(id: string, datos: DatosDeBaja) {
    return this.http.crear(`${RUTA}/${id}/bajas`, datos);
  }

  deshacerBaja(bajaId: string, motivo: string) {
    return this.http.crear(`${RUTA}/bajas/${bajaId}/anular`, { motivo });
  }

  sinFactura(id: string, total?: string) {
    return this.http.obtener<SalidaSinFactura>(`${RUTA}/${id}/sin-factura`, { total });
  }
}

export const apiPorFacturar = new ApiPorFacturar(clienteHttp);
