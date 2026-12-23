import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { DatosDeForma } from './datos-de-labor.js';
import type { LaborId } from './labor.js';
import { validarDatosDeForma } from './reglas-de-forma-de-labor.js';

export type FormaDeLaborId = Identificador<'FormaDeLabor'>;

export interface PropiedadesDeForma extends DatosDeForma {
  id: FormaDeLaborId;
  empresaId: Identificador<'Empresa'>;
  laborId: LaborId;
  activo: boolean;
}

type Pertenencia = Pick<PropiedadesDeForma, 'empresaId' | 'laborId'>;

const sinDecimalesDeSobra = (texto: string | null) => (texto === null ? null : Number(texto).toFixed(4));

/** Cómo se paga una labor: por día, por hora o a destajo, con su precio aparte (`precios_de_labor`). */
export class FormaDeLabor extends Entidad<FormaDeLaborId> {
  private constructor(private propiedades: PropiedadesDeForma) {
    super(propiedades.id);
  }

  static crear(de: Pertenencia, datos: DatosDeForma): FormaDeLabor {
    return new FormaDeLabor({ ...validarDatosDeForma(datos), ...de, id: Identificador.nuevo(), activo: true });
  }

  static reconstruir(propiedades: PropiedadesDeForma): FormaDeLabor {
    return new FormaDeLabor(propiedades);
  }

  /** ¿Cambiaría lo que se le paga a quien ya la tiene anotada? Eso no se edita si ya se usó. */
  cambiaComoSePaga(datos: DatosDeForma): boolean {
    const actual = this.propiedades;
    return (
      this.cambiaElSentidoDelPrecio(datos) ||
      actual.seSumaAlDia !== datos.seSumaAlDia ||
      sinDecimalesDeSobra(actual.m2PorUnidad) !== sinDecimalesDeSobra(datos.m2PorUnidad)
    );
  }

  /** ¿Un precio ya puesto pasaría a significar otra cosa (por caja en vez de por día)? */
  cambiaElSentidoDelPrecio(datos: DatosDeForma): boolean {
    const actual = this.propiedades;
    return (
      actual.forma !== datos.forma ||
      actual.unidad !== (datos.unidad?.trim() || null) ||
      actual.usaJornalDeLaPersona !== datos.usaJornalDeLaPersona
    );
  }

  cambiarDatos(datos: DatosDeForma): void {
    this.propiedades = { ...this.propiedades, ...validarDatosDeForma(datos) };
  }

  /** Al inactivarla deja de ser la propuesta. */
  cambiarEstado(activo: boolean): void {
    this.propiedades = { ...this.propiedades, activo, predeterminada: activo && this.propiedades.predeterminada };
  }

  instantanea(): Readonly<PropiedadesDeForma> {
    return { ...this.propiedades };
  }
}
