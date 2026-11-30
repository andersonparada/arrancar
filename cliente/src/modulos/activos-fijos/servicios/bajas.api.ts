import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type CausaDeBaja =
  | 'venta'
  | 'destruccion'
  | 'robo'
  | 'extravio'
  | 'donacion'
  | 'obsolescencia'
  | 'faltante_de_inventario'
  | 'devuelto_al_dueno'
  | 'otra';

export type OrigenDelCostoFiscal = 'en_libros' | 'documentado' | 'sin_documento' | 'criterio_del_contador';

/** Un aviso que el servidor da al registrar: se muestra, nunca bloquea. */
export interface AvisoDeBaja {
  codigo: string;
  mensaje: string;
}

/** La venta: a quién, por cuánto y la factura (FEL) que se emitió afuera; el dinero como texto. */
export interface DatosDeVenta {
  comprador: string;
  nitDelComprador: string;
  precio: string;
  iva: string;
  serieFel: string | null;
  numeroFel: string;
  autorizacionFel: string;
}

/** Lo que se manda para dar de baja o vender un activo. */
export interface DatosDeBaja {
  activoId: string;
  /** Solo si se da de baja una parte del grupo: el servidor lo divide. */
  cantidad?: number;
  /** Solo en la causa `faltante_de_inventario`: el inventario cerrado que lo propuso. */
  inventarioId?: string;
  fecha: string;
  causa: CausaDeBaja;
  descripcion: string;
  autorizadaPor: string;
  destinoDelBien: string | null;
  numeroDeDenuncia: string | null;
  venta: DatosDeVenta | null;
  /** Solo al vender un bien de control y solo con el permiso del contador. */
  costoFiscalDelContador: { monto: string; motivo: string } | null;
}

export type TipoDeActa = 'administrativa' | 'notarial';
export type EstadoDeBaja = 'vigente' | 'anulada';

/** El activo que se dio de baja, lo necesario para imprimir el acta. */
export interface ActivoDeBaja {
  id: string;
  codigo: string;
  descripcion: string;
  claseNombre: string;
  marca: string | null;
  modelo: string | null;
  numeroDeSerie: string | null;
  placa: string | null;
  cantidad: number;
}

/** Un componente que se dio de baja junto con su activo principal (la misma acta). */
export interface ComponenteDeBaja {
  activoId: string;
  codigo: string;
  descripcion: string;
}

/** Los totales y la causa del acto entero: un acta puede cubrir varios activos y el acta imprime esto. */
export interface ActoDeBaja {
  /** `venta` si algún activo del acto se vendió, aunque la fila de este activo sea «otra». */
  causa: CausaDeBaja;
  cantidadDeActivos: number;
  costo: string;
  depreciacionAcumuladaContable: string;
  valorEnLibros: string;
  costoFiscal: string;
  comprador: string | null;
  nitDelComprador: string | null;
  precio: string | null;
  iva: string | null;
  serieFel: string | null;
  numeroFel: string | null;
  autorizacionFel: string | null;
  resultadoContable: string | null;
  resultadoFiscal: string | null;
  origenDelCostoFiscal: OrigenDelCostoFiscal | null;
  motivoDelCostoFiscal: string | null;
}

/** Una baja o venta tal como la manda el servidor, con lo que lleva el acta; el dinero como texto. */
export interface Baja {
  id: string;
  numero: number;
  anioDeNumero: number;
  activo: ActivoDeBaja;
  fecha: string;
  causa: CausaDeBaja;
  descripcion: string;
  autorizadaPor: string;
  destinoDelBien: string | null;
  numeroDeDenuncia: string | null;
  tipoDeActa: TipoDeActa | null;
  tieneActa: boolean;
  tieneDenuncia: boolean;
  costo: string;
  depreciacionAcumuladaContable: string;
  valorEnLibros: string;
  costoFiscal: string;
  depreciacionAcumuladaFiscal: string;
  comprador: string | null;
  nitDelComprador: string | null;
  precio: string | null;
  iva: string | null;
  serieFel: string | null;
  numeroFel: string | null;
  autorizacionFel: string | null;
  resultadoContable: string | null;
  resultadoFiscal: string | null;
  origenDelCostoFiscal: OrigenDelCostoFiscal | null;
  motivoDelCostoFiscal: string | null;
  estado: EstadoDeBaja;
  anuladaEn: string | null;
  motivoDeAnulacion: string | null;
  componentes: ComponenteDeBaja[];
  acto: ActoDeBaja;
  avisos: AvisoDeBaja[];
}

const RUTA = '/activos-fijos/bajas';

export class ApiBajas {
  constructor(private readonly http: ClienteHttp) {}

  registrar(datos: DatosDeBaja) {
    return this.http.crear<Baja>(RUTA, datos);
  }

  obtener(id: string) {
    return this.http.obtener<Baja>(`${RUTA}/${id}`);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<Baja>(`${RUTA}/${id}/anular`, { motivo });
  }

  subirActa(id: string, archivo: File, tipoDeActa: TipoDeActa) {
    return this.http.subir<Baja>(`${RUTA}/${id}/acta`, archivo, { tipoDeActa });
  }

  subirDenuncia(id: string, archivo: File) {
    return this.http.subir<Baja>(`${RUTA}/${id}/denuncia`, archivo);
  }

  /** La dirección desde la que se abre el archivo en otra pestaña (la sesión viaja en la cookie). */
  direccionDelDocumento(id: string, documento: 'acta' | 'denuncia'): string {
    return `/api${RUTA}/${id}/${documento}`;
  }
}

export const apiBajas = new ApiBajas(clienteHttp);
