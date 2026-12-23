import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { AvisoDeBancos } from '../composables/movimientos/avisos-de-bancos';
import type { Movimiento } from './movimientos.api';
import type { CorteDeTarjeta } from './cortes-de-tarjeta.api';
import type { DatosDeDesmarcado } from './notas.api';

export type EstadoDeConciliacion = 'en_proceso' | 'elaborada' | 'autorizada';

/** Conciliación en la lista de una cuenta. */
export interface ConciliacionResumen {
  id: string;
  anio: number;
  mes: number;
  estado: EstadoDeConciliacion;
  elaboradaEn: string | null;
  autorizadaEn: string | null;
  /** Si ya tiene el archivo del estado de cuenta (para el ícono de la lista). */
  tieneEstadoDeCuenta: boolean;
  /** Fin del período: el último día del mes o, en una tarjeta, la fecha de corte. */
  hasta: string;
  /** El corte del emisor que concilia (solo tarjetas); `null` en las demás cuentas. */
  corteId: string | null;
}

/** El archivo del estado de cuenta; nunca trae la ruta ni el id: solo se abre por la ruta de la conciliación. */
export interface EstadoDeCuentaAdjuntado {
  tipoMime: string;
  tamanoBytes: number;
  /** Solo los PDF cuentan páginas. */
  paginas: number | null;
  sha256: string;
  nombreOriginal: string | null;
  subidoEn: string;
  subidoPorNombre: string | null;
}

export interface MovimientoConMarca extends Omit<
  Movimiento,
  'ligas' | 'puedeCorregir' | 'puedeAnular' | 'puedeEliminar' | 'parteDeApertura'
> {
  marcado: boolean;
  /** Nulo si no viene de la carga inicial. */
  parteDeApertura?: string | null;
}

export interface Periodo {
  anio: number;
  mes: number;
}

/** Las conciliaciones de una cuenta y el periodo que toca conciliar (nulo si no hay nada que conciliar). */
export interface ListaDeConciliaciones {
  conciliaciones: ConciliacionResumen[];
  periodoSiguiente: Periodo | null;
  /** Solo en una tarjeta de crédito (se concilia por corte): el corte que toca conciliar; si no, `null`. */
  corteSiguiente?: CorteDeTarjeta | null;
}

export interface Cuadratica {
  saldoInicial: string;
  ingresos: string;
  egresos: string;
  saldoFinal: string;
}

export interface Partida {
  movimientoId: string;
  fecha: string;
  monto: string;
  numeroDeCheque: number | null;
  beneficiario: string | null;
  referencia: string | null;
  /** Viene de la carga inicial (saldos iniciales). */
  deApertura?: boolean;
  parteDeApertura?: string | null;
  /** Solo en las cuotas de un cargo de tarjeta. */
  cuota?: { cargoId: string; numero: number; total: number };
}

export interface PartidasDeConciliacion {
  chequesEnCirculacion: Partida[];
  otrosDebitosEnTransito: Partida[];
  creditosEnTransito: Partida[];
  /** Cheques con fecha posterior que el banco ya pagó: restan en el saldo que debe mostrar el estado de cuenta. */
  cobradosAntesDeSuFecha?: Partida[];
  /** Cuotas de cargos de tarjeta que el emisor aún no facturó al corte (solo tarjetas). */
  cuotasPorFacturar?: Partida[];
}

/** Una cuota de un cargo de tarjeta que se marca en la conciliación del corte en que el emisor la facturó. */
export interface CuotaConMarca {
  id: string;
  /** El cargo por el total, del que es cuota. */
  movimientoId: string;
  numero: number;
  totalDeCuotas: number;
  /** La fecha del cargo. */
  fecha: string;
  monto: string;
  beneficiario: string | null;
  referencia: string | null;
  marcada: boolean;
}

/** El estado de cuenta del emisor que se concilia, como se transcribió al registrar el corte. */
export interface CorteDeLaConciliacion {
  id: string;
  fechaDeCorte: string;
  fechaLimiteDePago: string;
  /** Como lo dice el emisor: positivo = a cargo de la empresa. */
  saldoAlCorte: string;
  pagoMinimo: string | null;
  pagoDeContado: string | null;
}

/** El documento de conciliación completo: encabezado, cuadro cuadrático, partidas y candidatos, ya resuelto por el servidor. */
export interface Conciliacion {
  id: string;
  cuentaBancariaId: string;
  cuentaBancariaNombre: string | null;
  bancoNombre: string | null;
  numeroDeCuenta: string | null;
  empresaNombre: string | null;
  anio: number;
  mes: number;
  estado: EstadoDeConciliacion;
  elaboradaPorNombre: string | null;
  elaboradaEn: string | null;
  autorizadaPorNombre: string | null;
  autorizadaEn: string | null;
  candidatos: MovimientoConMarca[];
  /** Cheques con fecha posterior al fin del mes, marcados o no: el banco puede pagarlos antes de su fecha. */
  posfechadosCandidatos?: MovimientoConMarca[];
  /** El saldo del banco de la carga inicial, solo en la primera conciliación de la cuenta; `null` en las demás. */
  saldoInicialDelBancoDeLaApertura?: { fecha: string; monto: string } | null;
  /** Fin del período: el último día del mes o, en una tarjeta, la fecha de corte. */
  hasta?: string;
  /** Solo en la conciliación de una tarjeta; en ella los saldos van con el signo de los libros (negativo = por pagar). */
  corte?: CorteDeLaConciliacion | null;
  /** Las cuotas de la tarjeta que se pueden marcar; vacío en las demás cuentas. */
  cuotasCandidatas?: CuotaConMarca[];
  cuadratica: { libros: Cuadratica; banco: Cuadratica };
  partidas: PartidasDeConciliacion;
  saldoQueDebeMostrarElEstadoDeCuenta: string;
  /** El saldo final que el usuario transcribió del estado de cuenta del banco; `null` si aún no lo escribe. */
  saldoEstadoDeCuenta: string | null;
  /** Calculado menos transcrito; `null` sin saldo transcrito. */
  diferenciaConElEstadoDeCuenta: string | null;
  /** Elaborada antes de que se pidiera el saldo: no se puede autorizar, hay que devolverla. */
  previaAlSaldoTranscrito: boolean;
  /** El PDF o foto del estado de cuenta, o `null` si no se ha adjuntado. */
  estadoDeCuenta: EstadoDeCuentaAdjuntado | null;
  /** Solo al guardar las marcas: avisos que no bloquean (un posfechado de la carga inicial cobrado en el primer período). */
  avisos?: AvisoDeBancos[];
}

/** Las cuentas comunes se concilian por mes; una tarjeta de crédito, por corte. */
export interface DatosDeInicioDeConciliacion {
  cuentaBancariaId: string;
  anio?: number;
  mes?: number;
  corteId?: string;
}

/** Conciliación mensual por cuenta: sin Excel, todo desde la pantalla de conciliar; el usuario no escribe ningún saldo. */
export class ApiConciliaciones {
  constructor(private readonly http: ClienteHttp) {}

  /** Las conciliaciones de la cuenta y el periodo que propone el servidor para la siguiente. */
  listarDeLaCuenta(cuentaBancariaId: string) {
    return this.http.obtener<ListaDeConciliaciones>(`/bancos/cuentas-bancarias/${cuentaBancariaId}/conciliaciones`);
  }

  obtener(conciliacionId: string) {
    return this.http.obtener<Conciliacion>(`/bancos/conciliaciones/${conciliacionId}`);
  }

  iniciar(datos: DatosDeInicioDeConciliacion) {
    return this.http.crear<Conciliacion>('/bancos/conciliaciones', datos);
  }

  /** `cuotaIds` solo en las tarjetas: la lista completa de cuotas marcadas; sin ella las cuotas no cambian. */
  guardarMarcas(conciliacionId: string, movimientoIds: string[], cuotaIds?: string[]) {
    return this.http.reemplazar<Conciliacion>(`/bancos/conciliaciones/${conciliacionId}/marcas`, {
      movimientoIds,
      ...(cuotaIds ? { cuotaIds } : {}),
    });
  }

  /** Transcribe el saldo final del estado de cuenta (`null` lo borra); solo en proceso. */
  transcribirSaldo(conciliacionId: string, saldo: string | null) {
    return this.http.reemplazar<Conciliacion>(`/bancos/conciliaciones/${conciliacionId}/saldo-del-estado-de-cuenta`, {
      saldoEstadoDeCuenta: saldo,
    });
  }

  /** Sube (o reemplaza) el estado de cuenta, un solo archivo y sin campos de texto; solo en proceso. */
  subirEstadoDeCuenta(conciliacionId: string, archivo: File) {
    return this.http.subir<Conciliacion>(`/bancos/conciliaciones/${conciliacionId}/estado-de-cuenta`, archivo);
  }

  /** Quita el estado de cuenta adjunto; solo en proceso. */
  quitarEstadoDeCuenta(conciliacionId: string) {
    return this.http.eliminar<Conciliacion>(`/bancos/conciliaciones/${conciliacionId}/estado-de-cuenta`);
  }

  /** La dirección desde la que el visor y la pestaña nueva piden el archivo (la sesión viaja en la cookie). */
  direccionDelEstadoDeCuenta(conciliacionId: string): string {
    return `/api/bancos/conciliaciones/${conciliacionId}/estado-de-cuenta`;
  }

  /** Termina la conciliación: pasa de en proceso a elaborada. */
  terminar(conciliacionId: string) {
    return this.http.crear<Conciliacion>(`/bancos/conciliaciones/${conciliacionId}/terminar`);
  }

  /** Autoriza la conciliación elaborada (no puede hacerlo quien la elaboró): congela el documento y bloquea el mes. */
  autorizar(conciliacionId: string) {
    return this.http.crear<Conciliacion>(`/bancos/conciliaciones/${conciliacionId}/autorizar`);
  }

  /** Devuelve una conciliación elaborada a en proceso, con motivo. */
  devolver(conciliacionId: string, motivo: string) {
    return this.http.crear<Conciliacion>(`/bancos/conciliaciones/${conciliacionId}/devolver`, { motivo });
  }

  /** Quita la marca de Cuentas por pagar a una nota candidata del mes; solo en proceso, y la rechaza si está ligada a un pago. */
  desmarcarNota(conciliacionId: string, movimientoId: string, datos: DatosDeDesmarcado) {
    return this.http.crear<Movimiento>(
      `/bancos/conciliaciones/${conciliacionId}/notas/${movimientoId}/desmarcar`,
      datos,
    );
  }

  /** Elimina la conciliación (solo la última de su cuenta); no se puede deshacer. */
  eliminar(conciliacionId: string, motivo: string) {
    return this.http.crear<void>(`/bancos/conciliaciones/${conciliacionId}/eliminar`, { motivo });
  }
}

export const apiConciliaciones = new ApiConciliaciones(clienteHttp);
