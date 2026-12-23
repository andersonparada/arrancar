import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { MovimientoInvalido, RequiereInventarios } from '../../../dominio/errores-de-movimientos.js';
import { AutorizacionInvalida, AutorizacionRequerida } from '../../../dominio/errores-de-turnos.js';
import { MovimientoDeCaja, type DatosParaRegistrarMovimiento } from '../../../dominio/movimiento-de-caja.js';
import { accionAutorizable, centavosDelMonto, exigeSegundaPersona } from '../../../dominio/reglas-de-movimientos.js';
import type { Turno } from '../../../dominio/turno.js';
import type { SolicitudDeMovimiento } from '../../dto/movimiento.dto.js';
import { datosDeLaCompra } from './compra-desde-caja.js';
import { CORRELATIVO_DE_MOVIMIENTOS, type DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import { hashDeMovimiento, hashDelContenidoDelMovimiento } from './hash-de-operaciones-de-caja.js';

/** Lo que ya se calculó de la solicitud antes de crear el movimiento. */
interface Preparado {
  turno: Turno;
  solicitud: SolicitudDeMovimiento;
  monto: number;
  tope: number;
  fecha: string;
  necesitaAutorizacion: boolean;
}

type Numeracion = Pick<DatosParaRegistrarMovimiento, 'numero' | 'anioDeNumero'>;
type ClasesDelCatalogo = Pick<DatosParaRegistrarMovimiento, 'claseDelMedio' | 'tipoDelConcepto'>;

/** Los datos del dominio a partir de la solicitud, el turno, el número asignado y lo que dice el catálogo. */
function datosDelMovimiento(
  { turno, solicitud, monto, tope, necesitaAutorizacion }: Preparado,
  extra: Numeracion & ClasesDelCatalogo,
): DatosParaRegistrarMovimiento {
  const { empresaId, id, cajaId } = turno.instantanea();
  const { tipo, medioId, conceptoId, descripcion, referencia, fotoArchivoId, claveDeIdempotencia } = solicitud;
  return {
    ...extra,
    empresaId,
    turnoId: id.valor,
    cajaId,
    tipo,
    autorizacionId: necesitaAutorizacion ? solicitud.autorizacionId : null,
    medioId,
    montoEnCentavos: monto,
    conceptoId,
    descripcion,
    referencia,
    fotoArchivoId,
    movimientoRelacionadoId: null,
    claveDeIdempotencia,
    hashDelContenido: claveDeIdempotencia ? hashDelContenidoDelMovimiento(solicitud) : null,
    topeDeGastoEnCentavos: tope,
  };
}

/** Arma el movimiento de una solicitud con todo lo que la caja exige: turno abierto, catálogos, comprobante y autorización. */
export class ArmadorDeMovimientos {
  constructor(private readonly dependencias: DependenciasDeMovimientos) {}

  async armar(operador: Operador, solicitud: SolicitudDeMovimiento): Promise<MovimientoDeCaja> {
    const { funciones } = this.dependencias;
    if (solicitud.tipo === 'compra_de_inventario' && !(await funciones.controlaExistencias(operador.cuentaId))) {
      throw new RequiereInventarios();
    }
    const preparado = await this.preparar(operador, solicitud);
    const movimiento = await this.crear(preparado);
    if (preparado.necesitaAutorizacion) await this.consumirAutorizacion(operador, movimiento);
    if (solicitud.tipo === 'compra_de_inventario') await this.pedirLaCompra(movimiento, preparado);
    return movimiento;
  }

  private async preparar(operador: Operador, solicitud: SolicitudDeMovimiento): Promise<Preparado> {
    const { turnos, reloj, controles, comprobantes } = this.dependencias;
    const turno = await turnos.bloquear(solicitud.turnoId, 'compartir');
    if (!turno) throw new RecursoNoEncontrado('El turno');
    turno.exigirAbierto();
    const tope = await controles.topeDeGastoEnCentavos(operador.cuentaId, operador.empresaId);
    const monto = centavosDelMonto(solicitud.monto);
    const necesitaAutorizacion = exigeSegundaPersona(solicitud.tipo, monto, tope);
    if (necesitaAutorizacion && !solicitud.autorizacionId) throw new AutorizacionRequerida();
    await comprobantes.exigirNuevo(solicitud.fotoArchivoId);
    return { turno, solicitud, monto, tope, necesitaAutorizacion, fecha: await reloj.hoy(operador) };
  }

  private async crear(preparado: Preparado): Promise<MovimientoDeCaja> {
    const catalogo = await this.clasesDelCatalogo(preparado.solicitud);
    const { numero, anio } = await this.dependencias.correlativos.siguiente(
      CORRELATIVO_DE_MOVIMIENTOS,
      preparado.fecha,
    );
    return MovimientoDeCaja.registrar(datosDelMovimiento(preparado, { numero, anioDeNumero: anio, ...catalogo }));
  }

  /** El medio y el concepto escogidos existen y están activos; de ellos salen su clase y su tipo. */
  private async clasesDelCatalogo(solicitud: SolicitudDeMovimiento): Promise<ClasesDelCatalogo> {
    const medio = await this.dependencias.catalogo.medio(solicitud.medioId);
    if (!medio?.activo) throw new MovimientoInvalido('El medio de pago no existe o está inactivo.', 'medioId');
    return { claseDelMedio: medio.clase, tipoDelConcepto: await this.tipoDelConcepto(solicitud.conceptoId) };
  }

  private async tipoDelConcepto(conceptoId: string | null): Promise<'ingreso' | 'gasto' | null> {
    if (!conceptoId) return null;
    const concepto = await this.dependencias.catalogo.concepto(conceptoId);
    if (!concepto?.activo || concepto.esDeSistema) {
      throw new MovimientoInvalido('El concepto no existe o está inactivo.', 'conceptoId');
    }
    return concepto.tipo;
  }

  /** Gasta la autorización (un solo uso): debe ser de esta operación, para esta persona y no haber vencido. */
  private async consumirAutorizacion(operador: Operador, movimiento: MovimientoDeCaja): Promise<void> {
    const propias = movimiento.instantanea();
    const accion = accionAutorizable(propias.tipo);
    const consumida = await this.dependencias.autorizaciones.consumir({
      autorizacionId: propias.autorizacionId!,
      accion,
      cajaId: propias.cajaId,
      solicitadaPor: operador.usuarioId,
      monto: deCentavos(propias.montoEnCentavos),
      hashDeOperacion: hashDeMovimiento({ accion, ...propias }),
    });
    if (!consumida) throw new AutorizacionInvalida();
  }

  /** La compra desde la caja es una entrada a Inventarios por «compra sin factura» (§7.3). */
  private async pedirLaCompra(movimiento: MovimientoDeCaja, preparado: Preparado): Promise<void> {
    const orden = datosDeLaCompra(preparado.solicitud.compra, {
      movimientoId: movimiento.id.valor,
      fecha: preparado.fecha,
      fotoArchivoId: preparado.solicitud.fotoArchivoId,
      montoEnCentavos: preparado.monto,
    });
    const { documentoId } = await this.dependencias.compras.registrar(orden);
    movimiento.asociarDocumento(documentoId);
  }
}
