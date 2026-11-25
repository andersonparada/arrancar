import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { DatosDeContrato, EstadoDeContrato } from './datos-de-contrato.js';
import { datosValidosDeContrato, fechaDeContratoValida } from './datos-validos-de-contrato.js';
import { CambioDeLocalidadOClaseDeContrato, ContratoInvalido, ContratoNoVigente } from './errores-de-contrato.js';
import { textoObligatorio } from './reglas-de-parcela.js';

export type ContratoId = Identificador<'Contrato'>;

export interface PropiedadesDeContrato extends DatosDeContrato {
  id: ContratoId;
  empresaId: Identificador<'Empresa'>;
  /** Del correlativo `parcelas.contratos`. */
  numero: number;
  anioDeNumero: number;
  /** El nombre de la contraparte como estaba al registrar. */
  contraparte: string;
  estado: EstadoDeContrato;
  fechaDeTerminacion: string | null;
  motivoDeTerminacion: string | null;
  anuladoEn: Date | null;
  anuladoPor: string | null;
  motivoDeAnulacion: string | null;
}

/** Quién numera el contrato y de qué empresa es. */
export interface ContextoDeContrato {
  empresaId: Identificador<'Empresa'>;
  numero: number;
  anioDeNumero: number;
}

/**
 * Un contrato de tenencia (arrendamiento, usufructo, comodato, aparcería…) sobre una o varias parcelas de una
 * localidad. Sigue el ciclo vigente → terminado, o vigente → anulado (registrado por error); nunca se borra salvo
 * mientras sea vigente y sin cuotas documentadas.
 */
export class Contrato extends Entidad<ContratoId> {
  private constructor(private propiedades: PropiedadesDeContrato) {
    super(propiedades.id);
  }

  /**
   * @throws ContratoInvalido o RentaIncoherenteConLaClase si los datos no sirven.
   */
  static registrar(contexto: ContextoDeContrato, datos: DatosDeContrato, contraparte: string): Contrato {
    return new Contrato({
      ...datosValidosDeContrato(datos),
      id: Identificador.nuevo(),
      empresaId: contexto.empresaId,
      numero: contexto.numero,
      anioDeNumero: contexto.anioDeNumero,
      contraparte,
      estado: 'vigente',
      fechaDeTerminacion: null,
      motivoDeTerminacion: null,
      anuladoEn: null,
      anuladoPor: null,
      motivoDeAnulacion: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeContrato): Contrato {
    return new Contrato(propiedades);
  }

  /**
   * Cambia las condiciones. La localidad, la clase y el lado no cambian: para eso se anula y se registra otro.
   * @throws ContratoNoVigente si ya está terminado o anulado.
   * @throws CambioDeLocalidadOClaseDeContrato si intenta cambiar la localidad, la clase o el lado.
   */
  corregir(datos: DatosDeContrato, contraparte: string): void {
    this.exigirVigente();
    const { localidadId, clase, lado } = this.propiedades;
    if (datos.localidadId !== localidadId || datos.clase !== clase || datos.lado !== lado) {
      throw new CambioDeLocalidadOClaseDeContrato();
    }
    this.propiedades = { ...this.propiedades, ...datosValidosDeContrato(datos), contraparte };
  }

  /**
   * @throws ContratoNoVigente si ya está terminado o anulado.
   * @throws ContratoInvalido si la fecha es anterior al inicio o falta el motivo.
   */
  terminar(terminacion: { fecha: string; motivo: string }): void {
    this.exigirVigente();
    const fecha = fechaDeContratoValida(terminacion.fecha, 'Fecha de terminación');
    if (fecha < this.propiedades.fechaDeInicio) {
      throw new ContratoInvalido('La terminación no puede ser anterior al inicio del contrato.');
    }
    this.propiedades = {
      ...this.propiedades,
      estado: 'terminado',
      fechaDeTerminacion: fecha,
      motivoDeTerminacion: textoObligatorio(terminacion.motivo, 'Motivo', 300),
    };
  }

  /**
   * Anula un contrato registrado por error.
   * @throws ContratoNoVigente si ya está terminado o anulado.
   */
  anular(anulacion: { motivo: string; usuarioId: string; cuando: Date }): void {
    this.exigirVigente();
    this.propiedades = {
      ...this.propiedades,
      estado: 'anulado',
      anuladoEn: anulacion.cuando,
      anuladoPor: anulacion.usuarioId,
      motivoDeAnulacion: textoObligatorio(anulacion.motivo, 'Motivo', 300),
    };
  }

  instantanea(): Readonly<PropiedadesDeContrato> {
    return { ...this.propiedades };
  }

  private exigirVigente(): void {
    if (this.propiedades.estado !== 'vigente') throw new ContratoNoVigente();
  }
}
