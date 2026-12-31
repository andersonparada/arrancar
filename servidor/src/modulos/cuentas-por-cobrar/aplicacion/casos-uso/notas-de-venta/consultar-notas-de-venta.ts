import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ArchivoDeFactura } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { lineasPorElegir, nombreDeLaLinea, tipoDeNotaDeVenta } from '../../../dominio/nota-de-venta.js';
import type { LineaPorCertificar } from '../../../dominio/documento-por-certificar.js';
import type { DependenciasDeNotasDeVenta } from '../../apoyo/notas-de-venta/dependencias.js';
import { interesCobrableDe } from '../../apoyo/notas-de-venta/interes-de-la-nota.js';
import { situacionDeLaVenta, type SituacionDeLaVenta } from '../../apoyo/notas-de-venta/situacion.js';
import type { NotaDeVentaDto, NotasDeLaVentaDto } from '../../dto/nota-de-venta.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { NotaDeVentaGuardada } from '../../puertos/puertos-de-notas-de-venta.js';
import { tienePermiso } from '../../tiene-permiso.js';

export const PERMISO_DE_PEDIR_NOTAS = 'cuentas-por-cobrar.notas-de-venta.crear';

async function dtoDe(
  { facturas }: DependenciasDeNotasDeVenta,
  operador: Operador,
  { nota, rechazadaPorLaSat }: { nota: NotaDeVentaGuardada; rechazadaPorLaSat: boolean },
): Promise<NotaDeVentaDto> {
  const solicitud = nota.estado === 'en_tramite' ? null : await facturas.deLaNota(operador, nota.id);
  const { id, clase, tipoDte, montoCentavos, motivo, interes, estado, rechazo } = nota;
  return {
    ...{ id, clase, tipoDte, motivo, estado, rechazo, monto: deCentavos(montoCentavos), interes: interes !== null },
    rechazadaPorLaSat,
    documento: solicitud?.serie ? `${solicitud.serie}-${solicitud.numero}` : null,
    tienePdf: !!solicitud?.tienePdf,
    tieneXml: !!solicitud?.tieneXml,
    descartable: nota.estado === 'rechazada' && solicitud?.atendida === false,
  };
}

const conceptoDeLaVenta = (lineas: readonly LineaPorCertificar[]): string | null =>
  lineas.find((linea) => linea.conceptoDeIngresoId)?.conceptoDeIngresoId ?? null;

const opcionesDeLinea = (lineas: readonly LineaPorCertificar[]) =>
  lineasPorElegir(lineas)
    .map((linea) => ({ id: linea.lineaId!, nombre: nombreDeLaLinea(linea) }))
    .sort((una, otra) => una.nombre.localeCompare(otra.nombre, 'es'));

/** Las notas de una venta certificada y lo que se puede pedir. */
export class ConsultarNotasDeVenta extends CasoDeUsoConFuncion<string, NotasDeLaVentaDto, AsignacionesDelUsuario> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeNotasDeVenta) {
    super(dependencias.guardia);
  }

  protected override antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    return this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
  }

  /** @throws RecursoNoEncontrado si no la ve o no lleva certificador. */
  protected async correr(
    operador: Operador,
    ventaId: string,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<NotasDeLaVentaDto> {
    const situacion = await situacionDeLaVenta(this.dependencias, operador, { ventaId });
    const notas = await this.notasDe(operador, ventaId);
    const puede = tienePermiso(asignaciones, PERMISO_DE_PEDIR_NOTAS);
    return { ...(await this.paraPedir(operador, { situacion, asignaciones, puede })), notas };
  }

  private async notasDe(operador: Operador, ventaId: string): Promise<NotaDeVentaDto[]> {
    const rechazadas = await this.dependencias.rechazadasPorLaSat.deLaVenta(ventaId);
    const anotadas = new Set(rechazadas.map((rechazada) => rechazada.origenId));
    const notas = [];
    for (const nota of await this.dependencias.notas.deLaVenta(ventaId)) {
      notas.push(await dtoDe(this.dependencias, operador, { nota, rechazadaPorLaSat: anotadas.has(nota.id) }));
    }
    return notas;
  }

  private async paraPedir(
    operador: Operador,
    datos: { situacion: SituacionDeLaVenta; asignaciones: AsignacionesDelUsuario; puede: boolean },
  ): Promise<Omit<NotasDeLaVentaDto, 'notas'>> {
    const { situacion, puede } = datos;
    const puedeCrear = puede && situacion.razon === null;
    const hoy = await this.dependencias.reloj.hoy(operador);
    const interes = puedeCrear ? await interesCobrableDe(this.dependencias, operador, { ...datos, hoy }) : null;
    return {
      puedeCrear,
      razonParaNo: puede ? razonQueSeExplica(situacion) : null,
      tipoDeRebaja: tipoDeNotaDeVenta('rebaja', situacion.factura.tipoDte),
      conceptos: puedeCrear ? await this.dependencias.conceptos.listar() : [],
      lineasPorElegir: puedeCrear ? opcionesDeLinea(situacion.detalle.lineas) : [],
      conceptoSugeridoId: conceptoDeLaVenta(situacion.detalle.lineas),
      interesPendiente: interes ? deCentavos(interes.pendienteCentavos) : null,
    };
  }
}

/** A la anulada o sin ficha de cliente nunca se le ofrece: explicarlo en cada ficha solo confunde. */
const razonQueSeExplica = ({ venta, razon }: SituacionDeLaVenta) =>
  venta.estado === 'vigente' && venta.clienteId ? razon : null;

export interface PedidoDeArchivoDeNota {
  ventaId: string;
  notaId: string;
  tipo: 'pdf' | 'xml';
}

export class DescargarNotaDeVenta extends CasoDeUsoConFuncion<PedidoDeArchivoDeNota, ArchivoDeFactura> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeNotasDeVenta) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si la nota no es de esa venta, no se ve o el archivo no está. */
  protected async correr(operador: Operador, { ventaId, notaId, tipo }: PedidoDeArchivoDeNota) {
    const nota = await this.dependencias.notas.porId(notaId);
    if (!nota || nota.ventaId !== ventaId || nota.estado !== 'hecha') throw new RecursoNoEncontrado('La nota');
    const archivo = await this.dependencias.facturas.archivo(operador, notaId, tipo);
    if (!archivo) throw new RecursoNoEncontrado('El archivo de la nota');
    return archivo;
  }
}
