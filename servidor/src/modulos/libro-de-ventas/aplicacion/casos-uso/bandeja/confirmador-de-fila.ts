import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { DteEmitido } from '../../../dominio/bandeja/dte-emitido.js';
import {
  BorradorDeDteInvalido,
  ClienteNuevoSinConfirmar,
  DteAnteriorALaFechaDeInicio,
  DteEsUnaCompra,
  DteRegistradoEnOtraEmpresa,
} from '../../../dominio/bandeja/errores-de-bandeja.js';
import type { MotivoDeBloqueo } from '../../../dominio/bandeja/estado-de-dte.js';
import { exigirRegistrable } from '../../../dominio/bandeja/reglas-del-borrador.js';
import { ClienteNuevoSinPermiso } from '../../errores.js';
import type { DatosDeLaEmpresaParaVentas } from '../../puertos/puertos-de-documentos.js';
import type {
  AutorizacionesRegistradasFuera,
  ClientesNuevosPorNit,
  ConsultasDeLaBandeja,
  CreadorDeClientes,
  PedidoDeClienteNuevo,
  RepositorioDeDteEmitidos,
  RepositorioDeLotesDeDte,
} from '../../puertos/puertos-de-la-bandeja.js';
import type { RegistrarDocumentoDeVenta } from '../documentos/registrar-documento-de-venta.js';
import type { RespuestaSobreLasVentas } from '../../dto/solicitud-de-documento.js';
import { ProponedorDeDte } from './proponedor-de-dte.js';
import { decisionesDe, exigirCompleto, solicitudDesdeElDte } from './solicitud-desde-el-dte.js';

export interface DependenciasDelConfirmador {
  unidadDeTrabajo: UnidadDeTrabajo;
  filas: RepositorioDeDteEmitidos;
  lotes: RepositorioDeLotesDeDte;
  autorizaciones: AutorizacionesRegistradasFuera;
  consultasDeLaBandeja: ConsultasDeLaBandeja;
  creadorDeClientes: CreadorDeClientes;
  datosDeLaEmpresa: DatosDeLaEmpresaParaVentas;
  registrar: RegistrarDocumentoDeVenta;
}

/** Lo que cambia de una confirmación a otra: los clientes que el usuario confirmó crear y si puede crearlos. */
export interface OpcionesDelConfirmador {
  clientesNuevos: ClientesNuevosPorNit;
  /** El usuario tiene `clientes.crear`. */
  puedeCrearClientes: boolean;
  respuesta?: RespuestaSobreLasVentas;
  /** Aparta un intento del límite de registros sin guardar; lo que devuelve lo libera si la fila se guardó. */
  apartarCupo?: ApartarCupo;
}

export type ApartarCupo = () => Promise<() => void>;

const AVISO_DE_MONTOS = 'El total, el IVA y la fecha son los de la SAT; el DTE se registró con una sola línea.';
const AVISO_DE_TIPO = 'La SAT no dice si es un bien o un servicio: se usó el tipo del concepto de ingreso.';

/**
 * Registra una fila de la bandeja: la revisa y prepara su solicitud en una transacción (bloqueada la fila, creado el
 * cliente nuevo) y la registra con `RegistrarDocumentoDeVenta` en la suya, que también enlaza la fila con su documento.
 * Cada fila falla o se registra sola; el cliente creado queda aunque el registro falle.
 */
export class ConfirmadorDeFila {
  constructor(private readonly dependencias: DependenciasDelConfirmador) {}

  /**
   * @returns el documento registrado y sus avisos, sin repetir los iguales.
   * @throws RecursoNoEncontrado, DteRegistradoEnOtraEmpresa, DteEsUnaCompra, DteAnteriorALaFechaDeInicio y cualquier
   *   regla de la fila o del registro.
   */
  async confirmar(operador: Operador, id: string, opciones: OpcionesDelConfirmador) {
    const { unidadDeTrabajo, registrar } = this.dependencias;
    const motivo = await unidadDeTrabajo.ejecutar(operador, () => this.sincronizarBloqueo(operador, id));
    if (motivo) throw ERRORES_DE_BLOQUEO[motivo]();
    const preparada = await unidadDeTrabajo.ejecutar(operador, () => this.preparar(operador, id, opciones));
    const solicitud = { ...preparada.solicitud, ...opciones.respuesta };
    // Antes de buscar ventas anotadas: sin cupo, la fila ni se procesa y sigue pendiente (CWE-799).
    const liberar = await opciones.apartarCupo?.();
    const registrado = await registrar.ejecutar(operador, solicitud, { deLaSat: true });
    liberar?.();
    return { documentoId: registrado.documento.id!, avisos: [...new Set([...preparada.avisos, ...registrado.avisos])] };
  }

  /**
   * Deja la fila bloqueada por lo que hoy es cierto: una compra, un DTE ya registrado en otra empresa de la cuenta o uno
   * anterior a la fecha de inicio; y la libera si ya no lo es. @returns el motivo vigente, o `null` si no está bloqueada.
   */
  private async sincronizarBloqueo(operador: Operador, id: string): Promise<MotivoDeBloqueo | null> {
    const fila = await this.bloquear(id);
    const { estado, motivoDeBloqueo } = fila.instantanea();
    if (estado !== 'pendiente' && estado !== 'bloqueado') return null;
    const vigente = await this.motivoVigente(operador, fila);
    if (vigente === motivoDeBloqueo) return vigente;
    if (estado === 'bloqueado') fila.devolverAPendiente();
    if (vigente) fila.bloquear(vigente);
    await this.dependencias.filas.guardar(fila);
    return vigente;
  }

  private async motivoVigente(operador: Operador, fila: DteEmitido): Promise<MotivoDeBloqueo | null> {
    const { autorizacionFel, fechaEmision } = fila.instantanea();
    if (fila.esUnaCompra) return 'factura_especial_de_compra';
    if (await this.dependencias.autorizaciones.estaRegistrada(autorizacionFel)) return 'registrado_en_otra_empresa';
    const inicio = await this.dependencias.datosDeLaEmpresa.fechaDeInicio(operador);
    return inicio !== null && fechaEmision < inicio ? 'anterior_a_la_fecha_de_inicio' : null;
  }

  private async preparar(operador: Operador, id: string, opciones: OpcionesDelConfirmador) {
    const { lotes, consultasDeLaBandeja } = this.dependencias;
    const fila = await this.bloquear(id);
    const lote = await lotes.buscar(fila.instantanea().loteId);
    exigirRegistrable(fila, lote?.encabezadosNoReconocidos ?? []);
    const decisiones = decisionesDe(fila, await new ProponedorDeDte(consultasDeLaBandeja).proponer(fila));
    const clienteId = decisiones.clienteId ?? (await this.resolverCliente(operador, fila, opciones));
    const completas = exigirCompleto(fila, { ...decisiones, clienteId });
    const avisoDeTipo = completas.tipoDeLinea === null ? [AVISO_DE_TIPO] : [];
    return { solicitud: solicitudDesdeElDte(fila, completas), avisos: [AVISO_DE_MONTOS, ...avisoDeTipo] };
  }

  /** El cliente de un NIT nuevo se crea con lo que el usuario confirmó (Terceros no duplica el NIT); el consumidor final no lleva. */
  private async resolverCliente(
    operador: Operador,
    fila: DteEmitido,
    opciones: OpcionesDelConfirmador,
  ): Promise<string | null> {
    const { tipoDeIdentificacion, nitReceptor } = fila.instantanea();
    if (tipoDeIdentificacion === 'cf') return null;
    if (tipoDeIdentificacion !== 'nit') {
      throw new BorradorDeDteInvalido('Escoja el cliente: el receptor no se identifica con NIT.');
    }
    const pedido = opciones.clientesNuevos[nitReceptor];
    if (!pedido) throw new ClienteNuevoSinConfirmar(nitReceptor);
    return this.pedirAlTercero(operador, nitReceptor, { pedido, puedeCrearClientes: opciones.puedeCrearClientes });
  }

  /** Terceros dice si el NIT es nuevo o ya es suyo cuando rechaza por falta de permiso. */
  private async pedirAlTercero(
    operador: Operador,
    nit: string,
    datos: Pick<PedidoDeClienteNuevo, 'pedido' | 'puedeCrearClientes'>,
  ): Promise<string | null> {
    try {
      return await this.dependencias.creadorDeClientes.crear(operador, { nit, ...datos });
    } catch (error) {
      if (!(error instanceof AccesoDenegado) || datos.puedeCrearClientes) throw error;
      const accion = (error.detalles as { accion?: string } | undefined)?.accion;
      throw new ClienteNuevoSinPermiso(nit, accion === 'agregar_papel' ? accion : 'crear');
    }
  }

  private async bloquear(id: string): Promise<DteEmitido> {
    const fila = await this.dependencias.filas.bloquear(Identificador.desde<'DteEmitido'>(id));
    if (!fila) throw new RecursoNoEncontrado('El DTE emitido');
    return fila;
  }
}

const ERRORES_DE_BLOQUEO: Record<MotivoDeBloqueo, () => Error> = {
  registrado_en_otra_empresa: () => new DteRegistradoEnOtraEmpresa(),
  anterior_a_la_fecha_de_inicio: () => new DteAnteriorALaFechaDeInicio(),
  factura_especial_de_compra: () => new DteEsUnaCompra(),
};
