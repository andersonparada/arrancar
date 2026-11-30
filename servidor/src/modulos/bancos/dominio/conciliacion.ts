import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { aCentavos, deCentavos } from './centavos.js';
import { exigirEvidenciaParaTerminar, exigirSaldoQueCoincide, SaldoTranscrito } from './estado-de-cuenta.js';
import { AutorizaQuienElaboro, ConciliacionNoEstaElaborada, ConciliacionNoEstaEnProceso } from './errores.js';

export type ConciliacionId = Identificador<'Conciliacion'>;

/** en_proceso: se marca. elaborada: la terminó quien concilia. autorizada: otra persona la autorizó y bloqueó el mes. */
export type EstadoDeConciliacion = 'en_proceso' | 'elaborada' | 'autorizada';

/** Año y mes (1 a 12) de una conciliación. */
export interface Periodo {
  anio: number;
  mes: number;
}

/** Lo que el usuario escribe al iniciar una conciliación: ya no escribe ningún saldo. */
export interface DatosDeConciliacion extends Periodo {
  cuentaBancariaId: string;
}

/** Los saldos y totales que se congelan al autorizar (columnas `numeric(14,2)` de la tabla). */
export interface FotoDelCalculo {
  saldoSegunLibros: string;
  saldoCalculadoEstadoDeCuenta: string;
  totalChequesEnCirculacion: string;
  totalOtrosDebitosEnTransito: string;
  totalCreditosEnTransito: string;
  /** Cheques de fecha posterior marcados (§2.6); cero en las autorizadas antes de existir esta partida. */
  totalCobradosAntesDeSuFecha: string;
  /** Solo en la conciliación de una tarjeta: las cuotas que el emisor aún no facturó al corte; `null` en las demás. */
  totalCuotasPorFacturar?: string | null;
}

/** Quien autoriza: el superacceso no queda sujeto a la separación de funciones. */
export interface QuienAutoriza {
  usuarioId: string;
  esSuperacceso: boolean;
}

export interface PropiedadesDeConciliacion extends DatosDeConciliacion {
  id: ConciliacionId;
  empresaId: Identificador<'Empresa'>;
  estado: EstadoDeConciliacion;
  elaboradaPor: string | null;
  elaboradaEn: Date | null;
  autorizadaPor: string | null;
  autorizadaEn: Date | null;
  foto: FotoDelCalculo | null;
  /** El saldo final que muestra el estado de cuenta del banco, transcrito por quien elabora; solo se compara. */
  saldoEstadoDeCuenta: string | null;
  /** Elaborada o autorizada antes de que se pidiera el saldo; solo la migración la marca. */
  previaAlSaldoTranscrito: boolean;
  /** El archivo del estado de cuenta (`core.archivos`); lo adjunta quien elabora mientras está en proceso. */
  estadoDeCuentaArchivoId: string | null;
  /** Fin del período: el último día del mes en las cuentas comunes; la fecha de corte en las tarjetas. */
  hasta: string;
  /** El corte del emisor que concilia: obligatorio en las tarjetas y nulo en las demás. */
  corteId: string | null;
}

/** Del corte del emisor, lo que la conciliación de una tarjeta copia al iniciar. */
export interface CorteParaConciliar {
  id: string;
  fechaDeCorte: string;
  /** Como lo dice el emisor (positivo = a cargo de la empresa). */
  saldoAlCorte: string;
}

/** Lo que se revisa al terminar la conciliación. */
export interface EvidenciaParaTerminar {
  /** El saldo que calculan hoy las marcas: el transcrito debe coincidir con él. */
  saldoCalculado: string;
  /** Lo dice la variable de la empresa: si es `true`, hace falta el archivo del estado de cuenta. */
  exigeEstadoDeCuenta: boolean;
}

/** El saldo del emisor (lo que se debe, positivo) con el signo de los libros de una tarjeta (un pasivo, negativo). */
function conSignoDeLibros(saldoDelEmisor: string): string {
  return deCentavos(-aCentavos(saldoDelEmisor));
}

/** El año o el mes de una conciliación no son válidos. */
export class PeriodoInvalido extends DatoInvalido {
  readonly codigo = 'periodo_invalido';
}

function datosValidos(datos: DatosDeConciliacion): DatosDeConciliacion {
  if (!Number.isInteger(datos.mes) || datos.mes < 1 || datos.mes > 12) {
    throw new PeriodoInvalido('El mes debe ser un número entre 1 y 12.');
  }
  if (!Number.isInteger(datos.anio) || datos.anio < 2000 || datos.anio > 2100) {
    throw new PeriodoInvalido('El año no es válido.');
  }
  return datos;
}

/** El último día del mes del periodo, `AAAA-MM-DD`. */
export function finDelMesDe({ anio, mes }: Periodo): string {
  const ultimoDia = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return `${anio}-${String(mes).padStart(2, '0')}-${String(ultimoDia).padStart(2, '0')}`;
}

/** El primer día del mes del periodo, `AAAA-MM-DD`. */
export function inicioDelMesDe({ anio, mes }: Periodo): string {
  return `${anio}-${String(mes).padStart(2, '0')}-01`;
}

/** El periodo inmediato siguiente (enero sigue a diciembre del año anterior). */
export function periodoSiguiente({ anio, mes }: Periodo): Periodo {
  return mes === 12 ? { anio: anio + 1, mes: 1 } : { anio, mes: mes + 1 };
}

/** El periodo inmediato anterior (diciembre precede a enero del año siguiente). */
export function periodoAnterior({ anio, mes }: Periodo): Periodo {
  return mes === 1 ? { anio: anio - 1, mes: 12 } : { anio, mes: mes - 1 };
}

/**
 * La conciliación de una cuenta con el estado de cuenta del banco, mes por mes.
 * El usuario no escribe ningún saldo que entre al cálculo: marca qué documentos aparecen en el
 * estado de cuenta (y transcribe su saldo final solo para compararlo) y el sistema arma el documento (cuadro cuadrático y partidas
 * detalladas). Flujo: `en_proceso` (se marca) → `elaborada` (quien concilia la
 * termina; ya no se cambian las marcas salvo que se devuelva) → `autorizada`
 * (otra persona, con permiso aparte; congela la foto del cálculo y bloquea el
 * mes en `ReglasDeLaCuenta`).
 */
export class Conciliacion extends Entidad<ConciliacionId> {
  private constructor(private propiedades: PropiedadesDeConciliacion) {
    super(propiedades.id);
  }

  /** @throws PeriodoInvalido si el año o el mes no son válidos. */
  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeConciliacion): Conciliacion {
    return new Conciliacion({
      ...datosValidos(datos),
      empresaId,
      id: Identificador.nuevo(),
      estado: 'en_proceso',
      elaboradaPor: null,
      elaboradaEn: null,
      autorizadaPor: null,
      autorizadaEn: null,
      foto: null,
      saldoEstadoDeCuenta: null,
      previaAlSaldoTranscrito: false,
      estadoDeCuentaArchivoId: null,
      hasta: finDelMesDe(datos),
      corteId: null,
    });
  }

  /**
   * La conciliación de una tarjeta: su período termina en la fecha de corte y su mes es el de esa fecha. El saldo del
   * estado de cuenta ya es el del corte, con el signo de los libros (el emisor dice lo que se debe; los libros, un saldo negativo).
   */
  static crearDeCorte(empresaId: Identificador<'Empresa'>, cuentaBancariaId: string, corte: CorteParaConciliar) {
    const [anio = 0, mes = 0] = corte.fechaDeCorte.split('-').map(Number);
    const conciliacion = Conciliacion.crear(empresaId, { cuentaBancariaId, anio, mes });
    conciliacion.propiedades = {
      ...conciliacion.propiedades,
      hasta: corte.fechaDeCorte,
      corteId: corte.id,
      saldoEstadoDeCuenta: conSignoDeLibros(corte.saldoAlCorte),
    };
    return conciliacion;
  }

  static reconstruir(propiedades: PropiedadesDeConciliacion): Conciliacion {
    return new Conciliacion(propiedades);
  }

  /** Guarda el saldo del estado de cuenta (o lo borra con `null`). @throws ConciliacionNoEstaEnProceso */
  transcribirSaldo(saldo: string | null): void {
    this.exigirEnProceso();
    const transcrito = saldo === null ? null : SaldoTranscrito.desde(saldo).texto;
    const saldoEstadoDeCuenta = transcrito !== null && this.esDeTarjeta ? conSignoDeLibros(transcrito) : transcrito;
    this.propiedades = { ...this.propiedades, saldoEstadoDeCuenta };
  }

  /**
   * Pone el archivo del estado de cuenta; si ya había uno, lo reemplaza.
   * @returns el id del archivo anterior (para que el caso de uso lo borre), o `null` si no había.
   * @throws ConciliacionNoEstaEnProceso
   */
  adjuntarEstadoDeCuenta(archivoId: string): string | null {
    this.exigirEnProceso();
    const anterior = this.propiedades.estadoDeCuentaArchivoId;
    this.propiedades = { ...this.propiedades, estadoDeCuentaArchivoId: archivoId };
    return anterior;
  }

  /**
   * Quita el archivo del estado de cuenta.
   * @returns el id del archivo quitado, para que el caso de uso lo borre; `null` si no tenía.
   * @throws ConciliacionNoEstaEnProceso
   */
  quitarEstadoDeCuenta(): string | null {
    this.exigirEnProceso();
    const anterior = this.propiedades.estadoDeCuentaArchivoId;
    this.propiedades = { ...this.propiedades, estadoDeCuentaArchivoId: null };
    return anterior;
  }

  /**
   * La da por terminada quien la elaboró: ya no se le cambian las marcas.
   * @throws ConciliacionNoEstaEnProceso
   * @throws FaltaElSaldoDelEstadoDeCuenta si no transcribió el saldo.
   * @throws SaldoDelEstadoDeCuentaNoCoincide si el saldo difiere del calculado.
   * @throws FaltaElEstadoDeCuenta si la empresa exige el archivo y no lo hay.
   */
  elaborar(usuarioId: string, evidencia: EvidenciaParaTerminar): void {
    this.exigirEnProceso();
    exigirEvidenciaParaTerminar({
      saldo: this.propiedades.saldoEstadoDeCuenta,
      calculado: evidencia.saldoCalculado,
      tieneArchivo: this.propiedades.estadoDeCuentaArchivoId !== null,
      exigeArchivo: evidencia.exigeEstadoDeCuenta,
    });
    this.propiedades = { ...this.propiedades, estado: 'elaborada', elaboradaPor: usuarioId, elaboradaEn: new Date() };
  }

  /**
   * Congela la foto del cálculo y bloquea el mes.
   * @throws ConciliacionNoEstaElaborada si no está elaborada.
   * @throws AutorizaQuienElaboro si autoriza quien la elaboró, salvo que sea de
   *   superacceso (soporte), que puede hacerlo todo.
   * @throws FaltaElSaldoDelEstadoDeCuenta si no tiene saldo transcrito (una previa se devuelve).
   * @throws SaldoDelEstadoDeCuentaNoCoincide si el saldo difiere del calculado de la foto.
   */
  autorizar({ usuarioId, esSuperacceso }: QuienAutoriza, foto: FotoDelCalculo): void {
    this.exigirElaborada();
    if (!esSuperacceso && this.propiedades.elaboradaPor === usuarioId) throw new AutorizaQuienElaboro();
    const { saldoEstadoDeCuenta, previaAlSaldoTranscrito } = this.propiedades;
    exigirSaldoQueCoincide(saldoEstadoDeCuenta, foto.saldoCalculadoEstadoDeCuenta, previaAlSaldoTranscrito);
    this.propiedades = {
      ...this.propiedades,
      estado: 'autorizada',
      autorizadaPor: usuarioId,
      autorizadaEn: new Date(),
      foto,
    };
  }

  /**
   * Regresa la conciliación a en_proceso para volver a marcar; conserva el saldo transcrito y, si era
   * previa al saldo, sigue desde aquí el flujo nuevo.
   * @throws ConciliacionNoEstaElaborada
   */
  devolver(): void {
    this.exigirElaborada();
    this.propiedades = {
      ...this.propiedades,
      estado: 'en_proceso',
      elaboradaPor: null,
      elaboradaEn: null,
      previaAlSaldoTranscrito: false,
    };
  }

  get estado(): EstadoDeConciliacion {
    return this.propiedades.estado;
  }

  get estaEnProceso(): boolean {
    return this.propiedades.estado === 'en_proceso';
  }

  get estaElaborada(): boolean {
    return this.propiedades.estado === 'elaborada';
  }

  get estaAutorizada(): boolean {
    return this.propiedades.estado === 'autorizada';
  }

  get periodo(): Periodo {
    const { anio, mes } = this.propiedades;
    return { anio, mes };
  }

  /** Si concilia el corte de una tarjeta de crédito. */
  get esDeTarjeta(): boolean {
    return this.propiedades.corteId !== null;
  }

  /** El último día de su período (el fin de su mes o la fecha de corte), `AAAA-MM-DD`. */
  finDelPeriodo(): string {
    return this.propiedades.hasta;
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeConciliacion> {
    return { ...this.propiedades };
  }

  /** @throws ConciliacionNoEstaEnProceso */
  exigirEnProceso(): void {
    if (!this.estaEnProceso) throw new ConciliacionNoEstaEnProceso();
  }

  private exigirElaborada(): void {
    if (!this.estaElaborada) throw new ConciliacionNoEstaElaborada();
  }
}
