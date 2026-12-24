import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';

export type MedioDePagoId = Identificador<'MedioDePago'>;

/** Los cuatro medios que el módulo reconoce por su clave y que se siembran de forma perezosa (§9.2). */
export type ClaveDeMedioDeSistema = 'efectivo' | 'tarjeta' | 'transferencia' | 'cheque';

/** Lo que el usuario puede escribir de un medio de pago. */
export interface DatosDeMedioDePago {
  nombre: string;
  esEfectivo: boolean;
  pideReferencia: boolean;
  activo: boolean;
}

export interface PropiedadesDeMedioDePago extends DatosDeMedioDePago {
  id: MedioDePagoId;
  empresaId: Identificador<'Empresa'>;
  claveDeSistema: ClaveDeMedioDeSistema | null;
}

/** Los medios de sistema que se siembran en toda empresa: efectivo es el único que cuenta en el arqueo. */
export const MEDIOS_DE_SISTEMA: readonly (DatosDeMedioDePago & { claveDeSistema: ClaveDeMedioDeSistema })[] = [
  { claveDeSistema: 'efectivo', nombre: 'Efectivo', esEfectivo: true, pideReferencia: false, activo: true },
  { claveDeSistema: 'tarjeta', nombre: 'Tarjeta', esEfectivo: false, pideReferencia: true, activo: true },
  { claveDeSistema: 'transferencia', nombre: 'Transferencia', esEfectivo: false, pideReferencia: true, activo: true },
  { claveDeSistema: 'cheque', nombre: 'Cheque', esEfectivo: false, pideReferencia: true, activo: true },
];

/** Un dato del medio de pago no cumple sus reglas. */
export class MedioDePagoInvalido extends DatoInvalido {
  readonly codigo = 'medio_de_pago_invalido';
}

/** Un medio de sistema no se inactiva, no cambia si cuenta como efectivo y no se elimina. */
/** El saldo del dinero guardado se suma con lo que el medio dice hoy: cambiarlo movería el pasado. */
export class EfectivoDelMedioFijo extends ReglaDeNegocioInfringida {
  readonly codigo = 'efectivo_del_medio_fijo';

  constructor() {
    super('Un medio de pago no cambia si es efectivo: inactívelo y cree otro.');
  }
}

export class MedioDeSistemaProtegido extends ReglaDeNegocioInfringida {
  readonly codigo = 'medio_de_sistema_protegido';
}

/** Recorta el texto y exige que no quede vacío. */
function textoObligatorio(texto: string, campo: string): string {
  const limpio = texto.trim();
  if (!limpio) throw new MedioDePagoInvalido(`Escriba "${campo}".`);
  return limpio;
}

/** Los textos obligatorios no pueden quedar vacíos. */
function datosValidos(datos: DatosDeMedioDePago): DatosDeMedioDePago {
  return { ...datos, nombre: textoObligatorio(datos.nombre, 'Nombre') };
}

/** Medio de pago de la empresa. Sus reglas van aquí, en el dominio. */
export class MedioDePago extends Entidad<MedioDePagoId> {
  private constructor(private propiedades: PropiedadesDeMedioDePago) {
    super(propiedades.id);
  }

  static crear(
    empresaId: Identificador<'Empresa'>,
    datos: DatosDeMedioDePago,
    claveDeSistema: ClaveDeMedioDeSistema | null = null,
  ): MedioDePago {
    return new MedioDePago({ ...datosValidos(datos), empresaId, claveDeSistema, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeMedioDePago): MedioDePago {
    return new MedioDePago(propiedades);
  }

  /** @throws MedioDeSistemaProtegido si es de sistema y se pide inactivarlo o cambiar si es efectivo. */
  cambiarDatos(datos: DatosDeMedioDePago): void {
    const nuevos = datosValidos(datos);
    const { claveDeSistema, esEfectivo } = this.propiedades;
    if (claveDeSistema && (!nuevos.activo || nuevos.esEfectivo !== esEfectivo)) {
      throw new MedioDeSistemaProtegido('Un medio de pago de sistema no se inactiva ni cambia si es efectivo.');
    }
    if (nuevos.esEfectivo !== esEfectivo) throw new EfectivoDelMedioFijo();
    this.propiedades = { ...this.propiedades, ...nuevos };
  }

  /** @throws MedioDeSistemaProtegido si es de sistema. */
  exigirEliminable(): void {
    if (this.propiedades.claveDeSistema)
      throw new MedioDeSistemaProtegido('Un medio de pago de sistema no se elimina.');
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeMedioDePago> {
    return { ...this.propiedades };
  }
}
