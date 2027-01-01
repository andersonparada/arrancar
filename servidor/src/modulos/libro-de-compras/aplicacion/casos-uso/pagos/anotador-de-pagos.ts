import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import {
  exigirPagoPosible,
  montoCorregido,
  montoDelPago,
  type DocumentoPagable,
  type MontoDelPago,
} from '../../../dominio/calculo-de-pago.js';
import { DocumentoSinPagos, NoHayNadaQueDevolver } from '../../../dominio/errores-de-pagos.js';
import { PagoDeCompraAclarado, PagoDeCompraRegistrado } from '../../../dominio/eventos-de-pago.js';
import type { SentidoDelPago } from '../../../dominio/pago-de-documento.js';
import type { DatosDelPago } from '../../../dominio/solicitud-de-pago.js';
import type {
  ModulosDelPago,
  MovimientoParaPagar,
  PagoNuevo,
  RepositorioDePagos,
} from '../../puertos/puertos-de-pagos.js';
import type { RepositorioDeDatosFiscalesDeEmpresa } from '../../puertos/repositorios-de-datos-fiscales.js';
import type { BancarizacionDelPago } from './bancarizacion-del-pago.js';
import { datosDelEvento } from './datos-del-evento-de-pago.js';
import type { MovimientoDelPago } from './movimiento-del-pago.js';

export interface DependenciasDelAnotador {
  pagos: RepositorioDePagos;
  modulosDelPago: ModulosDelPago;
  movimiento: MovimientoDelPago;
  bancarizacion: BancarizacionDelPago;
  datosFiscalesDeEmpresa: RepositorioDeDatosFiscalesDeEmpresa;
  reloj: Reloj;
  publicadorEventos: PublicadorEventos;
}

export interface PeticionDePago {
  documentoId: string;
  datos: DatosDelPago;
  sentido?: SentidoDelPago;
  notaId?: string;
  /** El pago que se corrige o se aclara. */
  corrigeAId?: string;
  /** Al corregir: lo que decía el pago anterior, para conservar lo entregado. */
  corregido?: MontoDelPago;
  /** Aclara un «No sé todavía»: conserva su monto; `porElContador` no genera partida. */
  aclaracion?: { monto: MontoDelPago; porElContador: boolean; fechaOriginal: string };
  /** Al ensayar una tanda: lo que las filas anteriores ya tomaron de ese movimiento. */
  apartadoDelMovimiento?: number;
}

export interface PagoAnotado {
  pagoId: string;
  avisos: string[];
}

export interface Preparado {
  nuevo: PagoNuevo;
  documento: DocumentoPagable;
  movimiento: MovimientoParaPagar | null;
  avisos: string[];
}

/** Anota un pago o una devolución dentro de la transacción en curso y avisa a Contabilidad con su evento. */
export class AnotadorDePagos {
  constructor(private readonly dependencias: DependenciasDelAnotador) {}

  async anotar(operador: Operador, peticion: PeticionDePago): Promise<PagoAnotado> {
    const guardado = await this.dependencias.pagos.bloquearDocumento(peticion.documentoId);
    if (!guardado) throw new DocumentoSinPagos();
    const preparado = await this.preparar(operador, peticion, guardado);
    const { nuevo, documento, movimiento, avisos } = preparado;
    const pagoId = await this.dependencias.pagos.agregar(nuevo);
    const datos = datosDelEvento(operador, { pago: { ...nuevo, id: pagoId }, documento, movimiento });
    const evento = { ...datos, fechaDelPagoAclarado: peticion.aclaracion?.fechaOriginal };
    const Evento = peticion.aclaracion ? PagoDeCompraAclarado : PagoDeCompraRegistrado;
    await this.dependencias.publicadorEventos.publicar([new Evento(evento)]);
    return { pagoId, avisos };
  }

  /** Las mismas reglas de `anotar` sobre un documento que aún no se guarda; no escribe nada. */
  ensayar(operador: Operador, peticion: PeticionDePago, documento: DocumentoPagable): Promise<Preparado> {
    return this.preparar(operador, peticion, documento);
  }

  private async preparar(
    operador: Operador,
    peticion: PeticionDePago,
    documento: DocumentoPagable,
  ): Promise<Preparado> {
    const { sentido = 'pago', datos } = peticion;
    const monto = montoDe(documento, peticion);
    const modulos = await this.dependencias.modulosDelPago.activos(operador);
    const pedido = { documento, sentido, montoCentavos: monto.monto, movimientoId: datos.movimientoBancarioId };
    const apartadoCentavos = peticion.apartadoDelMovimiento;
    const movimiento = await this.movimientoDe(operador, {
      ...pedido,
      apartadoCentavos,
      pide: datos.forma === 'banco' && modulos.bancos,
    });
    const fecha = await this.fechaDe(operador, { documento, sentido, datos, movimiento });
    const banco = await this.mirarBanco(operador, peticion, { documento, fecha });
    const nuevo = filaDelPago(peticion, {
      ...{ ...monto, fecha, conDineroGuardado: datos.forma === 'efectivo' && modulos.ventas },
      movimientoBancarioId: movimiento?.movimientoId ?? null,
      sinBancarizar: banco?.sinBancarizar === true,
    });
    return { nuevo, documento, movimiento, avisos: avisosDe(banco) };
  }

  /** Ni las devoluciones ni lo que ya partió el contador cuentan para la bancarización. */
  private async mirarBanco(
    operador: Operador,
    { sentido = 'pago', datos, aclaracion }: PeticionDePago,
    pagado: { documento: DocumentoPagable; fecha: string },
  ) {
    if (sentido !== 'pago' || aclaracion?.porElContador || pagado.documento.anulado) return null;
    const mirada = { ...pagado, forma: datos.forma, medio: datos.medioDelTercero };
    return this.dependencias.bancarizacion.mirar(operador, mirada);
  }

  private async movimientoDe(
    operador: Operador,
    { pide, ...pedido }: Parameters<MovimientoDelPago['exigir']>[1] & { pide: boolean },
  ): Promise<MovimientoParaPagar | null> {
    return pide ? this.dependencias.movimiento.exigir(operador, pedido) : null;
  }

  /** Con movimiento enlazado manda su fecha; una devolución sin fecha es de hoy. */
  private async fechaDe(
    operador: Operador,
    entrada: Pick<Preparado, 'documento' | 'movimiento'> & { sentido: SentidoDelPago; datos: DatosDelPago },
  ): Promise<string> {
    const { documento, movimiento, sentido, datos } = entrada;
    const hoy = await this.dependencias.reloj.hoy(operador);
    const propia = datos.fecha ?? (sentido === 'devolucion' ? hoy : null);
    const vigencia = await this.dependencias.datosFiscalesDeEmpresa.vigenteEn(operador.empresaId, documento.periodo);
    return exigirPagoPosible(
      documento,
      { ...datos, fecha: movimiento?.fecha ?? propia },
      { hoy, tipoDePersona: vigencia?.instantanea().tipoDePersona ?? null },
    );
  }
}

function montoDe(documento: DocumentoPagable, peticion: PeticionDePago): MontoDelPago {
  const { sentido = 'pago', datos, aclaracion, corregido } = peticion;
  if (aclaracion) return aclaracion.monto;
  if (corregido) return sentido === 'pago' ? montoCorregido(documento, corregido, datos) : corregido;
  return sentido === 'pago' ? montoDelPago(documento, datos) : devolucionDe(documento);
}

const avisosDe = (banco: { aviso: string | null } | null): string[] => (banco?.aviso ? [banco.aviso] : []);

type Calculado = MontoDelPago &
  Pick<PagoNuevo, 'fecha' | 'conDineroGuardado' | 'movimientoBancarioId' | 'sinBancarizar'>;

function filaDelPago(peticion: PeticionDePago, calculado: Calculado): PagoNuevo {
  const { datos, documentoId, sentido = 'pago', aclaracion } = peticion;
  return {
    ...calculado,
    ...{ documentoId, sentido, observacion: datos.observacion },
    forma: aclaracion?.porElContador ? 'contador' : datos.forma,
    medioDelTercero: datos.forma === 'propietario' ? datos.medioDelTercero : null,
    notaId: peticion.notaId ?? null,
    corrigeAId: peticion.corrigeAId ?? null,
    esAclaracion: aclaracion !== undefined,
  };
}

/** Se devuelve completo lo que el proveedor debe. */
function devolucionDe(documento: DocumentoPagable): MontoDelPago {
  if (documento.saldo >= 0) throw new NoHayNadaQueDevolver();
  return { monto: -documento.saldo, retencionNoPracticada: 0, tratoDeLaRetencion: null };
}
