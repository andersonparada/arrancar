import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { DatosDeBaja } from './datos-de-baja';
import type { FiltroDeMovimientos, Movimiento } from './movimientos.api';

/** Lo que se manda al registrar o corregir una nota; nunca lleva `saldoInicial` (eso se registra en la cuenta). */
export type DatosNota = Omit<
  Movimiento,
  | 'id'
  | 'saldoInicial'
  | 'cuentaBancariaNombre'
  | 'anuladoEn'
  | 'motivoDeAnulacion'
  | 'transferenciaId'
  | 'chequeId'
  | 'numeroDeCheque'
  | 'numero'
  | 'anioDeNumero'
  | 'moduloDeOrigen'
  | 'documentoDeOrigenId'
  | 'conciliacionId'
  | 'revertidoEn'
  | 'motivoDeReversion'
  | 'revierteAId'
  | 'parteDeApertura'
  | 'ligas'
  | 'puedeCorregir'
  | 'puedeAnular'
  | 'puedeEliminar'
  | 'puedeReclasificar'
  | 'conceptoNombre'
  | 'terceroId'
  | 'terceroNombre'
  | 'puedeAsignarTercero'
  | 'marcadaParaModulo'
  | 'desglose'
  | 'puedeMarcar'
  | 'puedeDesmarcar'
  | 'conceptoId'
  | 'moneda'
  | 'tipoDeCambio'
  | 'montoEnQuetzales'
  | 'fechaDelTipoDeCambio'
> & {
  tipo: 'credito' | 'debito';
  /** Obligatorio, salvo al registrar la nota ya marcada (la marca fija el concepto). */
  conceptoId?: string;
  /** Registrar la nota de débito ya marcada para Cuentas por pagar (exige ese módulo activo). */
  marcarParaCuentasPorPagar?: boolean;
  /** En una cuenta en moneda extranjera: acepta el tipo de cambio de un día anterior si faltó su publicación. */
  confirmarTipoAnterior?: boolean;
};

/** Quitar la marca: el motivo queda en la auditoría y el concepto es el que la nota lleva en adelante. */
export interface DatosDeDesmarcado {
  motivo: string;
  conceptoId: string;
}

/** Cambiar solo el concepto de hasta 200 movimientos a la vez (todo o nada). */
export interface DatosDeReclasificacion {
  movimientoIds: string[];
  conceptoId: string;
}

/** Cuántos cambiaron de concepto y cuántos ya lo tenían. */
export interface ResultadoDeReclasificacion {
  reclasificados: number;
  sinCambio: number;
}

/** Aceptar sugerencias: cada movimiento con su concepto (hasta 200, sin repetir). Con `porSugerencia` queda anotado en la auditoría. */
export interface DatosDeReclasificacionVarios {
  asignaciones: { movimientoId: string; conceptoId: string }[];
  porSugerencia: boolean;
}

const RUTA = '/bancos/notas';

/** Notas de crédito y de débito: registrarlas, corregirlas, anularlas (con su inverso) y eliminarlas. Sin Excel (es operación). */
export class ApiNotas {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtro: FiltroDeMovimientos = {}) {
    return this.http.obtener<Movimiento[]>(RUTA, filtro);
  }

  obtener(id: string) {
    return this.http.obtener<Movimiento>(`${RUTA}/${id}`);
  }

  crear(datos: DatosNota) {
    return this.http.crear<Movimiento>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosNota) {
    return this.http.reemplazar<Movimiento>(`${RUTA}/${id}`, datos);
  }

  /** Anula la nota: crea su movimiento inverso con la fecha escrita. Nada se borra. */
  anular(id: string, { motivo, fecha }: DatosDeBaja) {
    return this.http.crear<Movimiento>(`${RUTA}/${id}/anular`, { motivo, fecha });
  }

  /** Clasifica varios movimientos (notas o cheques) con un concepto; procede también en meses conciliados. */
  reclasificar(datos: DatosDeReclasificacion) {
    return this.http.crear<ResultadoDeReclasificacion>(`${RUTA}/reclasificar`, datos);
  }

  /** Clasifica cada movimiento pendiente con su propio concepto (todo o nada); es lo que hace «Usar» y «Aceptar lo sugerido». */
  reclasificarVarios(datos: DatosDeReclasificacionVarios) {
    return this.http.crear<ResultadoDeReclasificacion>(`${RUTA}/reclasificar-varios`, datos);
  }

  /** Marca la nota de débito para que Cuentas por pagar la aplique a facturas. */
  marcar(id: string) {
    return this.http.crear<Movimiento>(`${RUTA}/${id}/marcar`, {});
  }

  /** Quita la marca: el motivo queda en la auditoría y la nota pasa al concepto elegido. */
  desmarcar(id: string, datos: DatosDeDesmarcado) {
    return this.http.crear<Movimiento>(`${RUTA}/${id}/desmarcar`, datos);
  }

  /** Elimina de verdad una nota limpia; el motivo queda en la auditoría. */
  eliminar(id: string, motivo: string) {
    return this.http.eliminar(`${RUTA}/${id}`, { motivo });
  }
}

export const apiNotas = new ApiNotas(clienteHttp);
