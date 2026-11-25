import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { AprobarLaPropia, EstadoDePartidaInvalido, PartidaInvalida } from './errores-de-partida.js';
import { exigirCuadrada, invertida, type LineaDePartida } from './linea-de-partida.js';
import { periodoDeFecha } from './periodo.js';
import {
  camposDeNuevaPartida,
  camposEditables,
  type Aprobador,
  type NumeroDePartida,
  type PartidaId,
  type PropiedadesDePartida,
} from './propiedades-de-partida.js';
import type { ContextoDePartida, DatosDePartida } from './reglas-de-partida.js';
import { LARGO_MAXIMO_DEL_MOTIVO_DE_REVERSA, type EstadoDePartida } from './tipos-de-partida.js';

export type { Aprobador, NumeroDePartida, PartidaId, PropiedadesDePartida } from './propiedades-de-partida.js';

/**
 * Asiento de partida doble. Una manual nace en borrador, se envía a aprobar (si la empresa lo pide) y se contabiliza,
 * con número correlativo; lo contabilizado no se edita ni se borra: se anula (período abierto) o se reversa (C. Com.
 * art. 373).
 */
export class Partida extends Entidad<PartidaId> {
  private constructor(private propiedades: PropiedadesDePartida) {
    super(propiedades.id);
  }

  /** @throws PartidaInvalida, FechaFutura o TipoNoPermitidoEnElPeriodo13 si los datos no cumplen las reglas. */
  static crearManual(empresaId: Identificador<'Empresa'>, datos: DatosDePartida, contexto: ContextoDePartida): Partida {
    return new Partida({
      id: Identificador.nuevo(),
      empresaId,
      ...camposDeNuevaPartida(),
      ...camposEditables(datos, contexto),
    });
  }

  static reconstruir(propiedades: PropiedadesDePartida): Partida {
    return new Partida(propiedades);
  }

  /**
   * La partida que anula el efecto de otra contabilizada: líneas inversas, glosa «Reversa de la partida N: motivo» y
   * tipo corrección. Nace en borrador; el caso de uso la contabiliza.
   * @throws EstadoDePartidaInvalido si la original no está contabilizada; PartidaInvalida si falta el motivo.
   */
  static reversaDe(original: Partida, datos: { fecha: string; motivo: string }): Partida {
    const { numero, estado, lineas, esConciliatoria } = original.propiedades;
    if (estado !== 'contabilizada') throw new EstadoDePartidaInvalido('reversar', estado);
    const motivo = datos.motivo.trim();
    if (!motivo || motivo.length > LARGO_MAXIMO_DEL_MOTIVO_DE_REVERSA) {
      throw new PartidaInvalida(
        `Escriba el motivo de la reversa (hasta ${LARGO_MAXIMO_DEL_MOTIVO_DE_REVERSA} caracteres).`,
      );
    }
    const periodo = periodoDeFecha(datos.fecha, false);
    return new Partida({
      id: Identificador.nuevo(),
      empresaId: original.propiedades.empresaId,
      ...camposDeNuevaPartida(),
      tipo: 'correccion',
      fecha: datos.fecha,
      ejercicio: periodo.ejercicio,
      mes: periodo.mes,
      glosa: `Reversa de la partida ${numero}: ${motivo}`,
      total: original.propiedades.total,
      esConciliatoria,
      reversaDeId: original.id,
      lineas: lineas.map(invertida),
    });
  }

  get estado(): EstadoDePartida {
    return this.propiedades.estado;
  }

  get fecha(): string {
    return this.propiedades.fecha;
  }

  get respaldoArchivoId(): string | null {
    return this.propiedades.respaldoArchivoId;
  }

  get ejercicio(): number {
    return this.propiedades.ejercicio;
  }

  get mes(): number {
    return this.propiedades.mes;
  }

  get lineas(): readonly LineaDePartida[] {
    return this.propiedades.lineas;
  }

  /** Cambia lo que se escribe de la partida. @throws EstadoDePartidaInvalido si no está en borrador. */
  editarBorrador(datos: DatosDePartida, contexto: ContextoDePartida): void {
    this.exigirEstado('editar', ['borrador']);
    this.propiedades = { ...this.propiedades, ...camposEditables(datos, contexto) };
  }

  /** Solo un borrador se edita o se elimina; lo demás se anula o se reversa. @throws EstadoDePartidaInvalido */
  exigirBorrador(accion: string): void {
    this.exigirEstado(accion, ['borrador']);
  }

  /** Pasa a «por aprobar»; ya debe cuadrar. @throws EstadoDePartidaInvalido, PartidaDescuadrada */
  enviarAAprobar(usuarioId: string): void {
    this.exigirEstado('enviar', ['borrador']);
    exigirCuadrada(this.propiedades.lineas);
    this.propiedades = { ...this.propiedades, estado: 'por_aprobar', enviadaPor: usuarioId };
  }

  /** Vuelve a borrador para corregirla. @throws EstadoDePartidaInvalido */
  devolver(): void {
    this.exigirEstado('devolver', ['por_aprobar']);
    this.propiedades = { ...this.propiedades, estado: 'borrador', enviadaPor: null };
  }

  /**
   * Deja constancia de quién aprueba. Devuelve `true` si aprobó la que él mismo envió (excepción que se audita).
   * @throws EstadoDePartidaInvalido, AprobarLaPropia
   */
  aprobar(aprobador: Aprobador, ahora: Date): boolean {
    this.exigirEstado('aprobar', ['por_aprobar']);
    const esPropia = this.propiedades.enviadaPor === aprobador.usuarioId;
    if (esPropia && !aprobador.puedeAprobarPropias) throw new AprobarLaPropia();
    this.propiedades = { ...this.propiedades, aprobadaPor: aprobador.usuarioId, aprobadaEn: ahora };
    return esPropia;
  }

  /** Debe tener dos líneas o más y el Debe igual al Haber. @throws PartidaDescuadrada */
  exigirCuadrada(): void {
    exigirCuadrada(this.propiedades.lineas);
  }

  /** Le da su número y la hace efectiva. @throws EstadoDePartidaInvalido, PartidaDescuadrada */
  contabilizar({ numero, anio }: NumeroDePartida): void {
    this.exigirEstado('contabilizar', ['borrador', 'por_aprobar']);
    exigirCuadrada(this.propiedades.lineas);
    this.propiedades = { ...this.propiedades, estado: 'contabilizada', numero, anioDeNumero: anio };
  }

  /** @throws EstadoDePartidaInvalido si no está contabilizada; PartidaInvalida si falta el motivo. */
  anular(datos: { usuarioId: string; motivo: string; ahora: Date }): void {
    this.exigirEstado('anular', ['contabilizada']);
    const motivo = datos.motivo.trim();
    if (!motivo || motivo.length > 500)
      throw new PartidaInvalida('Escriba el motivo de la anulación (hasta 500 caracteres).');
    this.propiedades = {
      ...this.propiedades,
      estado: 'anulada',
      anuladaEn: datos.ahora,
      anuladaPor: datos.usuarioId,
      motivoDeAnulacion: motivo,
    };
  }

  /** Deja si la partida mueve alguna cuenta de control, según las cuentas al contabilizarla. */
  ponerConciliatoria(esConciliatoria: boolean): void {
    this.propiedades = { ...this.propiedades, esConciliatoria };
  }

  /** Guarda o cambia el archivo de respaldo. @throws EstadoDePartidaInvalido si ya no es borrador. */
  ponerRespaldo(archivoId: string | null): void {
    this.exigirEstado('adjuntar un respaldo a', ['borrador']);
    this.propiedades = { ...this.propiedades, respaldoArchivoId: archivoId };
  }

  instantanea(): Readonly<PropiedadesDePartida> {
    return { ...this.propiedades, lineas: [...this.propiedades.lineas] };
  }

  private exigirEstado(accion: string, permitidos: readonly EstadoDePartida[]): void {
    if (!permitidos.includes(this.propiedades.estado)) {
      throw new EstadoDePartidaInvalido(accion, this.propiedades.estado);
    }
  }
}
