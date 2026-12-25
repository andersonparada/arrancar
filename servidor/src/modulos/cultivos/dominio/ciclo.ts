import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { RangoDeFechas } from './area-disponible.js';
import { CicloNoCerrado } from './errores-de-cierres.js';
import { HechoPosteriorAlOcupanteNuevo } from './errores-de-reapertura.js';
import { CicloInvalido, CicloNoAbierto } from './errores-de-ciclos.js';
import { datosValidosDeCiclo, exigirFecha, exigirSiembraAntesDeCosecha, type DatosDeCiclo } from './datos-de-ciclo.js';
import type { BaseDeLaCosecha } from './base-de-la-cosecha.js';
import type { ConfiguracionDeCosechasDelCiclo } from './configuracion-de-cosechas-del-ciclo.js';
import type { ParcelaDeCiclo } from './parcelas-de-siembra.js';
import type { ClaseDeCiclo } from './reglas-de-clase.js';
import { enDiaMesAnio } from './subproducto-tras-cierre.js';

export type CicloId = Identificador<'Ciclo'>;
export type EstadoDeCiclo = 'planificado' | 'en_curso' | 'cerrado' | 'anulado';

/** La anulación: cuándo (fecha contable) y por qué; quién y a qué hora lo pone la base. */
export interface AnulacionDeCiclo {
  fecha: string;
  motivo: string;
}

export interface PropiedadesDeCiclo extends DatosDeCiclo {
  id: CicloId;
  empresaId: Identificador<'Empresa'>;
  estado: EstadoDeCiclo;
  fechaDeSiembra: string | null;
  fechaDeCierre: string | null;
  /** Si se reabrió: la fecha del cierre que se revirtió, hasta donde ocupó la parcela mientras estuvo cerrado. */
  fechaDeCierreRevertido: string | null;
  saldoInicialEn: string | null;
  anulacion: AnulacionDeCiclo | null;
  /** Lo que la primera cosecha copió de la configuración; nulo mientras el ciclo no tenga cosechas. */
  configuracionDeCosechas: ConfiguracionDeCosechasDelCiclo | null;
  /** Con qué se calcula la renta en porcentaje; se copia con la primera cosecha y ya no cambia. */
  baseDeLaCosecha: BaseDeLaCosecha | null;
}

export type { DatosDeCiclo };

/** Lo que un ciclo permite cambiar después de creado. */
export type CambiosDeCiclo = Omit<
  DatosDeCiclo,
  'codigo' | 'clase' | 'localidadId' | 'cultivoId' | 'plantacionId' | 'divididoDeCicloId'
>;

/** Ciclo de cultivo: la unidad de costo. Sus reglas van aquí, en el dominio. */
export class Ciclo extends Entidad<CicloId> {
  /** Solo en un ciclo reabierto: desde cuándo otro ciclo o plantación ocupa su parcela. No se guarda. */
  private ocupanteNuevoDesde: string | null = null;

  private constructor(private propiedades: PropiedadesDeCiclo) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeCiclo): Ciclo {
    return new Ciclo({
      ...datosValidosDeCiclo(datos),
      id: Identificador.nuevo(),
      empresaId,
      estado: 'planificado',
      fechaDeSiembra: null,
      fechaDeCierre: null,
      fechaDeCierreRevertido: null,
      saldoInicialEn: null,
      anulacion: null,
      configuracionDeCosechas: null,
      baseDeLaCosecha: null,
    });
  }

  /** El ciclo que nace de dividir otro: ya está sembrado, así que entra «en curso» con la siembra del origen. */
  static crearDividido(empresaId: Identificador<'Empresa'>, datos: DatosDeCiclo, fechaDeSiembra: string): Ciclo {
    const ciclo = Ciclo.crear(empresaId, datos);
    ciclo.propiedades = { ...ciclo.propiedades, estado: 'en_curso', fechaDeSiembra };
    return ciclo;
  }

  static reconstruir(propiedades: PropiedadesDeCiclo): Ciclo {
    return new Ciclo(propiedades);
  }

  get clase(): ClaseDeCiclo {
    return this.propiedades.clase;
  }

  /** Si todavía se puede cambiar: ni cerrado ni anulado. */
  estaAbierto(): boolean {
    return this.propiedades.estado === 'planificado' || this.propiedades.estado === 'en_curso';
  }

  /** Si ya cerró: solo un subproducto puede cosecharse después, y según la configuración de la empresa. */
  estaCerrado(): boolean {
    return this.propiedades.estado === 'cerrado';
  }

  /** La configuración copiada en la primera cosecha, o nula si el ciclo aún no la fijó. */
  get configuracionDeCosechas(): ConfiguracionDeCosechasDelCiclo | null {
    return this.propiedades.configuracionDeCosechas;
  }

  /** Copia la configuración en la primera cosecha. Si ya estaba fijada no la cambia. Devuelve si cambió algo. */
  fijarConfiguracionDeCosechas(configuracion: ConfiguracionDeCosechasDelCiclo): boolean {
    if (this.propiedades.configuracionDeCosechas !== null) return false;
    const { coproductoAparte, subproductoAparte, sinProduccionEsperada } = configuracion;
    this.propiedades = {
      ...this.propiedades,
      configuracionDeCosechas: { coproductoAparte, subproductoAparte, sinProduccionEsperada },
    };
    return true;
  }

  get baseDeLaCosecha(): BaseDeLaCosecha | null {
    return this.propiedades.baseDeLaCosecha;
  }

  /** Copia la base de la renta en porcentaje si el ciclo aún no la tiene; devuelve si la fijó. */
  fijarBaseDeLaCosecha(base: BaseDeLaCosecha): boolean {
    if (this.propiedades.baseDeLaCosecha !== null) return false;
    this.propiedades = { ...this.propiedades, baseDeLaCosecha: base };
    return true;
  }

  /** Los días que ocupa el ciclo: desde la siembra (o la planeada) hasta la cosecha esperada, si la hay. */
  rango(): RangoDeFechas {
    const { fechaDeSiembra, fechaDeSiembraPlaneada, fechaDeCosechaEsperada } = this.propiedades;
    return { desde: fechaDeSiembra ?? fechaDeSiembraPlaneada, hasta: fechaDeCosechaEsperada };
  }

  /**
   * Cambia lo que se puede cambiar: nunca la clase, la localidad ni el cultivo (`diseno-cultivos.md` §5.18).
   * @throws CicloNoAbierto si está cerrado o anulado.
   */
  cambiarDatos(cambios: CambiosDeCiclo): void {
    this.exigirAbierto();
    const { codigo, clase, localidadId, cultivoId, plantacionId, divididoDeCicloId } = this.propiedades;
    const fijos = { codigo, clase, localidadId, cultivoId, plantacionId, divididoDeCicloId };
    const datos = datosValidosDeCiclo({ ...cambios, ...fijos });
    exigirSiembraAntesDeCosecha(this.propiedades.fechaDeSiembra, datos.fechaDeCosechaEsperada);
    this.propiedades = { ...this.propiedades, ...datos };
  }

  /**
   * Cambia las parcelas (y, si se da, la producción esperada) por una división o por deshacerla.
   * @throws CicloNoAbierto si está cerrado o anulado.
   */
  cambiarParcelas(parcelas: ParcelaDeCiclo[], produccionEsperada: string | null = null): void {
    this.exigirAbierto();
    const datos = datosValidosDeCiclo({
      ...this.propiedades,
      parcelas,
      produccionEsperada: produccionEsperada ?? this.propiedades.produccionEsperada,
    });
    this.propiedades = { ...this.propiedades, ...datos };
  }

  /** La siembra real: pasa a «en curso». Si ya estaba en curso, solo corrige la fecha. */
  registrarSiembra(fecha: string): void {
    this.exigirAbierto();
    exigirFecha(fecha, 'Siembra');
    exigirSiembraAntesDeCosecha(fecha, this.propiedades.fechaDeCosechaEsperada);
    this.propiedades = { ...this.propiedades, fechaDeSiembra: fecha, estado: 'en_curso' };
  }

  /**
   * Abierto, o ya cerrado y el trabajo es de antes del cierre: lo que se anota tarde se admite y su costo va a variación.
   */
  admiteTrabajoDel(fecha: string): boolean {
    const { estado, fechaDeCierre } = this.propiedades;
    return this.estaAbierto() || (estado === 'cerrado' && fechaDeCierre !== null && fecha <= fechaDeCierre);
  }

  /**
   * La primera labor, aplicación o asignación de un ciclo planificado lo pasa a «en curso» sin tocar la fecha de siembra
   * (una labor puede ser la preparación del suelo). Devuelve si cambió algo.
   */
  ponerEnCurso(): boolean {
    if (this.propiedades.estado !== 'planificado') return false;
    this.propiedades = { ...this.propiedades, estado: 'en_curso' };
    return true;
  }

  /**
   * Anota la fecha de corte de su saldo inicial (carga inicial) y lo pasa a «en curso»: ya lleva costo. Todos los renglones
   * del saldo de un ciclo comparten la misma fecha.
   * @throws CicloNoAbierto si está cerrado o anulado.
   * @throws CicloInvalido si ya tenía otra fecha de corte.
   */
  registrarSaldoInicial(fechaDeCorte: string): void {
    this.exigirAbierto();
    const { saldoInicialEn } = this.propiedades;
    if (saldoInicialEn !== null && saldoInicialEn !== fechaDeCorte)
      throw new CicloInvalido(`El saldo inicial del ciclo ya tiene fecha de corte (${enDiaMesAnio(saldoInicialEn)}).`);
    this.propiedades = { ...this.propiedades, saldoInicialEn: fechaDeCorte };
    this.ponerEnCurso();
  }

  /**
   * Corrige la fecha de corte de su saldo inicial (carga inicial, con la carga abierta).
   * @throws CicloNoAbierto si está cerrado o anulado.
   * @throws CicloInvalido si el ciclo no tiene saldo inicial.
   */
  corregirSaldoInicial(fechaDeCorte: string): void {
    this.exigirAbierto();
    if (this.propiedades.saldoInicialEn === null) throw new CicloInvalido('El ciclo no tiene saldo inicial.');
    this.propiedades = { ...this.propiedades, saldoInicialEn: fechaDeCorte };
  }

  /**
   * Quita la marca del saldo inicial. Sin siembra real y sin otros registros vuelve a «planificado»; si tuvo alguno, aunque
   * esté anulado o sin costo, sigue «en curso»: eso no se deshace al anular.
   * @throws CicloNoAbierto si está cerrado o anulado.
   * @throws CicloInvalido si el ciclo no tiene saldo inicial.
   */
  quitarSaldoInicial({ conRegistrosPropios }: { conRegistrosPropios: boolean }): void {
    this.exigirAbierto();
    if (this.propiedades.saldoInicialEn === null) throw new CicloInvalido('El ciclo no tiene saldo inicial.');
    const sinEmpezar = this.propiedades.fechaDeSiembra === null && !conRegistrosPropios;
    this.propiedades = { ...this.propiedades, saldoInicialEn: null, estado: sinEmpezar ? 'planificado' : 'en_curso' };
  }

  /** @throws CicloNoAbierto si ya está cerrado o anulado. */
  anular(anulacion: AnulacionDeCiclo): void {
    this.exigirAbierto();
    const motivo = anulacion.motivo.trim();
    if (!motivo || motivo.length > 300)
      throw new CicloInvalido('El motivo de la anulación lleva de 1 a 300 caracteres.');
    exigirFecha(anulacion.fecha, 'Fecha de la anulación');
    this.propiedades = { ...this.propiedades, estado: 'anulado', anulacion: { ...anulacion, motivo } };
  }

  /**
   * Cierra el ciclo en la fecha (la liquidación la hace el caso de uso).
   * @throws CicloNoAbierto si ya está cerrado o anulado.
   * @throws CicloInvalido si la fecha no es válida o es anterior a la siembra.
   */
  cerrar(fecha: string): void {
    this.exigirAbierto();
    exigirFecha(fecha, 'Fecha del cierre');
    const { fechaDeSiembra } = this.propiedades;
    if (fechaDeSiembra && fecha < fechaDeSiembra)
      throw new CicloInvalido('La fecha del cierre no puede ser anterior a la siembra.');
    this.propiedades = { ...this.propiedades, estado: 'cerrado', fechaDeCierre: fecha, fechaDeCierreRevertido: null };
  }

  /**
   * Vuelve a `en_curso`. Un ciclo anual o productivo guarda la fecha del cierre revertido: de ahí en adelante ya no ocupa
   * la parcela ni entra en los repartos. Una formación no la guarda (`conCorte: false`): nunca dejó el terreno ni dejó de
   * acumular costo, así que queda como si no se hubiera cerrado.
   * @throws CicloNoCerrado si el ciclo no está cerrado.
   */
  reabrir(opciones: { conCorte: boolean } = { conCorte: true }): void {
    if (this.propiedades.estado !== 'cerrado') throw new CicloNoCerrado();
    const { fechaDeCierre } = this.propiedades;
    this.propiedades = {
      ...this.propiedades,
      estado: 'en_curso',
      fechaDeCierre: null,
      fechaDeCierreRevertido: opciones.conCorte ? fechaDeCierre : null,
    };
  }

  /** Lo pone el repositorio al leer un ciclo reabierto: la siembra más temprana del que ocupa ahora su parcela. */
  conOcupanteNuevoDesde(fecha: string | null): this {
    this.ocupanteNuevoDesde = fecha;
    return this;
  }

  /**
   * Un ciclo reabierto cuya parcela ya tiene otro ocupante no admite hechos (labores, aplicaciones, cosechas, costos)
   * con fecha posterior a la siembra de ese ocupante (`diseno-cultivos.md`, CU-8: tercera revisión).
   * @throws HechoPosteriorAlOcupanteNuevo
   */
  exigirHechoAnteriorAlOcupanteNuevo(fecha: string): void {
    if (this.ocupanteNuevoDesde !== null && fecha > this.ocupanteNuevoDesde)
      throw new HechoPosteriorAlOcupanteNuevo({ fecha, ocupanteDesde: this.ocupanteNuevoDesde });
  }

  private exigirAbierto(): void {
    if (!this.estaAbierto()) throw new CicloNoAbierto();
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeCiclo> {
    return { ...this.propiedades };
  }
}
