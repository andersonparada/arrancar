import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { OrdenNoEditable } from './errores.js';
import { exigirDatosValidos, exigirMotivo } from './reglas-de-la-orden.js';

export type OrdenId = Identificador<'Orden'>;

export const ESTADOS_DE_ORDEN = ['borrador', 'por_autorizar', 'vigente', 'cerrada', 'anulada'] as const;
export type EstadoDeOrden = (typeof ESTADOS_DE_ORDEN)[number];

/** Lo que se le puede hacer a una orden tal como está; el permiso de cada cosa va aparte. */
export interface AccionesDeOrden {
  corregir: boolean;
  enviar: boolean;
  compartir: boolean;
  cerrar: boolean;
  anular: boolean;
  eliminar: boolean;
  recibir: boolean;
}

interface Situacion {
  estado: EstadoDeOrden;
  numero: number | null;
  /** Si tiene recibos vigentes: ya no se anula. */
  conRecepciones?: boolean;
  /** Si tiene facturas ligadas vigentes: tampoco se anula. */
  conFacturas?: boolean;
}

export function accionesDe({
  estado,
  numero,
  conRecepciones = false,
  conFacturas = false,
}: Situacion): AccionesDeOrden {
  const borrador = estado === 'borrador';
  const vigente = estado === 'vigente';
  return {
    corregir: borrador || vigente,
    enviar: borrador,
    compartir: vigente,
    cerrar: vigente,
    anular: estado !== 'cerrada' && estado !== 'anulada' && !conRecepciones && !conFacturas,
    recibir: vigente,
    eliminar: borrador && numero === null,
  };
}

/** Lo que el usuario escribe del encabezado de una orden. */
export interface DatosDeOrden {
  proveedorId: string;
  fecha: string;
  fechaEsperada: string | null;
  localidadId: string | null;
  departamentoId: string | null;
  moneda: string;
  /** Informativo: no decide ningún total. */
  tipoDeCambioPactado: string | null;
  condiciones: string | null;
  observaciones: string | null;
}

/** Lo que calcula el servidor: en centavos, con el tipo oficial del día en que se guarda. */
export interface MontosDeOrden {
  totalConIva: number;
  totalEnQuetzales: number;
  tipoDeCambioOficial: string;
}

/** Quién cerró o anuló, cuándo y por qué. */
export interface Desenlace {
  usuarioId: string;
  en: Date;
  motivo: string;
}

export interface PropiedadesDeOrden extends DatosDeOrden, MontosDeOrden {
  id: OrdenId;
  empresaId: string;
  cuentaId: string;
  numero: number | null;
  anioDeNumero: number | null;
  enviadaEn: Date | null;
  estado: EstadoDeOrden;
  version: number;
  /** Cambia con cada escritura, también en borrador y al enviar: dice si quien actúa vio lo último. */
  revision: number;
  cierre: Desenlace | null;
  anulacion: Desenlace | null;
}

export interface Envio {
  numero: number;
  anio: number;
  en: Date;
  montos: MontosDeOrden;
}

interface NuevaOrden {
  empresaId: string;
  cuentaId: string;
  datos: DatosDeOrden;
  montos: MontosDeOrden;
}

/**
 * Lo que se pide a un proveedor. Nace en borrador; al enviarse recibe su número y queda vigente. Desde ahí cada
 * corrección sube la versión, y lo numerado ya no se elimina: se cierra o se anula.
 */
export class Orden extends Entidad<OrdenId> {
  private constructor(private propiedades: PropiedadesDeOrden) {
    super(propiedades.id);
  }

  static crear({ empresaId, cuentaId, datos, montos }: NuevaOrden): Orden {
    exigirDatosValidos(datos);
    const sinEnviar = { numero: null, anioDeNumero: null, enviadaEn: null, cierre: null, anulacion: null };
    return new Orden({
      ...datos,
      ...montos,
      ...sinEnviar,
      id: Identificador.nuevo(),
      empresaId,
      cuentaId,
      estado: 'borrador',
      version: 1,
      revision: 1,
    });
  }

  static desde(propiedades: PropiedadesDeOrden): Orden {
    return new Orden(propiedades);
  }

  instantanea(): Readonly<PropiedadesDeOrden> {
    return this.propiedades;
  }

  get estaNumerada(): boolean {
    return this.propiedades.numero !== null;
  }

  /** @throws OrdenNoEditable si no está en borrador ni vigente. */
  exigirCorregible(): void {
    const { estado } = this.propiedades;
    if (estado !== 'borrador' && estado !== 'vigente')
      throw new OrdenNoEditable('Solo se corrige una orden en borrador o vigente.');
  }

  /** Lo vigente pasa a una versión nueva; el borrador se reescribe. */
  corregir(datos: DatosDeOrden, montos: MontosDeOrden): void {
    this.exigirCorregible();
    exigirDatosValidos(datos);
    const { estado, version } = this.propiedades;
    const siguiente = estado === 'vigente' ? version + 1 : version;
    this.cambiar({ ...datos, ...montos, version: siguiente });
  }

  exigirEnviable(): void {
    if (this.propiedades.estado !== 'borrador') throw new OrdenNoEditable('Esta orden ya se envió.');
  }

  enviar({ numero, anio, en, montos }: Envio): void {
    this.exigirEnviable();
    this.cambiar({
      ...montos,
      numero: this.propiedades.numero ?? numero,
      anioDeNumero: this.propiedades.anioDeNumero ?? anio,
      enviadaEn: this.propiedades.enviadaEn ?? en,
      estado: 'vigente',
    });
  }

  /** Lo que ya no se espera. @throws OrdenNoEditable si no está vigente. */
  cerrar(cierre: Desenlace): void {
    if (this.propiedades.estado !== 'vigente') throw new OrdenNoEditable('Solo se cierra una orden vigente.');
    this.cambiar({ estado: 'cerrada', cierre: exigirMotivo(cierre) });
  }

  /** Con algo ya recibido no se anula: se cierra lo que no va a llegar. */
  anular(anulacion: Desenlace, conRecepciones = false, conFacturas = false): void {
    const { estado } = this.propiedades;
    if (estado === 'cerrada' || estado === 'anulada') throw new OrdenNoEditable('Esta orden ya no se puede anular.');
    if (conRecepciones)
      throw new OrdenNoEditable(
        'Ya se anotó que llegó algo de esta orden: anule primero esos recibos o cierre lo que no va a llegar.',
      );
    if (conFacturas)
      throw new OrdenNoEditable(
        'Esta orden tiene facturas ligadas: desligue primero esas facturas o cierre lo pendiente.',
      );
    this.cambiar({ estado: 'anulada', anulacion: exigirMotivo(anulacion) });
  }

  /** Se recibió o se cerró algo: quien tenga la orden abierta debe volver a leerla. @throws si no está vigente. */
  anotarMovimiento(): void {
    if (this.propiedades.estado !== 'vigente') throw new OrdenNoEditable('Solo se recibe de una orden enviada.');
    this.cambiar({});
  }

  /**
   * Se ligó o desligó una factura, que también llega después de cerrada. Lo cerrado ya no se reescribe.
   * @throws OrdenNoEditable si nunca estuvo en firme.
   */
  anotarFactura(): void {
    const { estado } = this.propiedades;
    if (estado !== 'vigente' && estado !== 'cerrada')
      throw new OrdenNoEditable('Solo se liga la factura de una orden enviada.');
    if (estado === 'vigente') this.cambiar({});
  }

  /** @throws OrdenNoEditable si ya tiene número: eso se anula. */
  exigirEliminable(): void {
    if (this.propiedades.estado !== 'borrador' || this.estaNumerada)
      throw new OrdenNoEditable('Solo se elimina un borrador sin número: esta orden se anula.');
  }

  private cambiar(cambios: Partial<PropiedadesDeOrden>): void {
    this.propiedades = { ...this.propiedades, ...cambios, revision: this.propiedades.revision + 1 };
  }
}
