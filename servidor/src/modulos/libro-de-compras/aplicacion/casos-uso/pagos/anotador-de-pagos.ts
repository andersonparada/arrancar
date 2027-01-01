import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import { exigirPagoPosible, type DocumentoPagable, type MontoDelPago } from '../../../dominio/calculo-de-pago.js';
import { ANOTE_LA_SALIDA_APARTE } from '../../../dominio/avisos-del-dinero-guardado.js';
import type { DecisionDelEfectivo } from '../../../dominio/efectivo-guardado.js';
import { DocumentoSinPagos } from '../../../dominio/errores-de-pagos.js';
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
import type { PermisosDelOperador } from '../../puertos/puertos-del-dinero-guardado.js';
import type { BancarizacionDelPago } from './bancarizacion-del-pago.js';
import { datosDelEvento } from './datos-del-evento-de-pago.js';
import type { EfectivoDelPago, EfectivoPorMover } from './efectivo-del-pago.js';
import { filaDelPago, montoDe } from './fila-del-pago.js';
import type { MovimientoDelPago } from './movimiento-del-pago.js';

export interface DependenciasDelAnotador {
  pagos: RepositorioDePagos;
  modulosDelPago: ModulosDelPago;
  movimiento: MovimientoDelPago;
  efectivo: EfectivoDelPago;
  permisos: PermisosDelOperador;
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
  /** Al ensayar una tanda: lo que las filas anteriores ya sacan del dinero guardado. */
  apartadoDelGuardado?: number;
  /** Al corregir: la reversa del pago anterior fue a hoy, y el dinero del nuevo va igual. */
  causaDeHoy?: EfectivoPorMover['causaDeHoy'];
  /** El movimiento ya lo eligió alguien que puede ver Bancos (confirmar la bandeja, corregir sin cambiarlo). */
  movimientoYaElegido?: boolean;
}

export interface PagoAnotado {
  pagoId: string;
  avisos: string[];
}

export interface Preparado {
  nuevo: PagoNuevo;
  documento: DocumentoPagable;
  movimiento: MovimientoParaPagar | null;
  /** Lo que su efectivo hace con el dinero guardado. */
  guardado: DecisionDelEfectivo;
  tipoDePersona: 'individual' | 'juridica' | null;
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
    // El dinero guardado va de último: su candado se toma después de la factura y del pago.
    const delGuardado = preparado.guardado.mueve
      ? await this.dependencias.efectivo.mover(operador, pagoId, porMover(peticion, preparado))
      : [];
    const datos = datosDelEvento(operador, { pago: { ...nuevo, id: pagoId }, documento, movimiento });
    const evento = { ...datos, fechaDelPagoAclarado: peticion.aclaracion?.fechaOriginal };
    const Evento = peticion.aclaracion ? PagoDeCompraAclarado : PagoDeCompraRegistrado;
    await this.dependencias.publicadorEventos.publicar([new Evento(evento)]);
    return { pagoId, avisos: [...avisos, ...delGuardado] };
  }

  /** Las mismas reglas de `anotar` sobre un documento que aún no se guarda; no escribe nada. */
  async ensayar(operador: Operador, peticion: PeticionDePago, documento: DocumentoPagable): Promise<Preparado> {
    const preparado = await this.preparar(operador, peticion, documento);
    if (preparado.guardado.mueve) {
      const apartado = peticion.apartadoDelGuardado ?? 0;
      await this.dependencias.efectivo.revisar(operador, porMover(peticion, preparado), apartado);
    }
    return preparado;
  }

  private async preparar(
    operador: Operador,
    peticion: PeticionDePago,
    documento: DocumentoPagable,
  ): Promise<Preparado> {
    const { sentido = 'pago', datos } = peticion;
    const monto = montoDe(documento, peticion);
    const movimiento = await this.movimientoDe(operador, peticion, { documento, montoCentavos: monto.monto });
    const tipoDePersona = await this.tipoDePersona(operador, documento);
    const fecha = await this.fechaDe(operador, { documento, sentido, datos, movimiento }, tipoDePersona);
    const banco = await this.mirarBanco(operador, peticion, { documento, fecha });
    const guardado = await this.dependencias.efectivo.planear(operador, { sentido, datos, fecha });
    const nuevo = filaDelPago(peticion, {
      ...{ ...monto, fecha, mueveElGuardado: guardado.mueve },
      movimientoBancarioId: movimiento?.movimientoId ?? null,
      sinBancarizar: banco?.sinBancarizar === true,
    });
    const delContador = await this.avisosDelContador(operador, peticion, fecha);
    const avisos = [...avisosDe(banco), ...guardado.avisos, ...delContador];
    return { nuevo, documento, movimiento, guardado, tipoDePersona, avisos };
  }

  /** «Mi contador ya hizo la partida» no saca nada: la salida, si la hubo, se anota aparte. */
  private async avisosDelContador(operador: Operador, { aclaracion }: PeticionDePago, fecha: string) {
    if (!aclaracion?.porElContador) return [];
    return (await this.dependencias.efectivo.lleva(operador, fecha)) ? [ANOTE_LA_SALIDA_APARTE] : [];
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

  /** El permiso se revisa antes de leer el movimiento: el rechazo es el mismo exista o no. */
  private async movimientoDe(
    operador: Operador,
    { sentido = 'pago', datos, movimientoYaElegido, apartadoDelMovimiento: apartadoCentavos }: PeticionDePago,
    pagado: { documento: DocumentoPagable; montoCentavos: number },
  ): Promise<MovimientoParaPagar | null> {
    const { modulosDelPago, permisos, movimiento } = this.dependencias;
    if (datos.forma !== 'banco' || !(await modulosDelPago.activos(operador)).bancos) return null;
    if (!movimientoYaElegido && !(await permisos.tiene(operador, 'bancos.movimientos.ver'))) throw new AccesoDenegado();
    const pedido = { ...pagado, sentido, movimientoId: datos.movimientoBancarioId, apartadoCentavos };
    return movimiento.exigir(operador, pedido);
  }

  private async tipoDePersona(operador: Operador, { periodo }: DocumentoPagable) {
    const vigencia = await this.dependencias.datosFiscalesDeEmpresa.vigenteEn(operador.empresaId, periodo);
    return vigencia?.instantanea().tipoDePersona ?? null;
  }

  /** Con movimiento enlazado manda su fecha; una devolución sin fecha es de hoy. */
  private async fechaDe(
    operador: Operador,
    entrada: Pick<Preparado, 'documento' | 'movimiento'> & { sentido: SentidoDelPago; datos: DatosDelPago },
    tipoDePersona: Preparado['tipoDePersona'],
  ): Promise<string> {
    const { documento, movimiento, sentido, datos } = entrada;
    const hoy = await this.dependencias.reloj.hoy(operador);
    const propia = datos.fecha ?? (sentido === 'devolucion' ? hoy : null);
    const pedido = { ...datos, fecha: movimiento?.fecha ?? propia };
    return exigirPagoPosible(documento, pedido, { hoy, tipoDePersona });
  }
}

const avisosDe = (banco: { aviso: string | null } | null): string[] => (banco?.aviso ? [banco.aviso] : []);

function porMover(peticion: PeticionDePago, { nuevo, documento, tipoDePersona }: Preparado): EfectivoPorMover {
  const { sentido, fecha, monto: montoCentavos } = nuevo;
  const como = peticion.aclaracion || peticion.corrigeAId ? 'cambiar' : 'registrar';
  const { corrigeAId: reemplazaAPagoId, causaDeHoy } = peticion;
  return { sentido, documento, fecha, montoCentavos, como, tipoDePersona, reemplazaAPagoId, causaDeHoy };
}
