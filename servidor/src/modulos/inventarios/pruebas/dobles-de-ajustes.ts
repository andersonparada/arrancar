import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { AjusteDto, FiltrosDeAjustes, LineaDeAjusteDto } from '../aplicacion/dto/ajuste.dto.js';
import type { ConsultasDeAjustes, ConsultasDeCorrecciones } from '../aplicacion/puertos/entorno-de-ajustes.js';
import type {
  AjusteGuardado,
  CambioDeEstadoDeAjuste,
  CorreccionDeLinea,
  CostoDeLinea,
  LineaPorCompletar,
  RepositorioDeAjustes,
  SoporteCompletado,
} from '../aplicacion/puertos/repositorio-de-ajustes.js';
import type { SalidaCorregible } from '../dominio/correccion-de-salida.js';
import type { EntradaParaSobrante, OrigenDeEntrada } from '../dominio/costeo/ultima-entrada.js';
import { deCentavosEnteros, deDiezmilesimas } from '../dominio/decimales.js';
import type { KardexEnMemoria } from './dobles-del-kardex.js';
import { conSoporteDeLaLinea } from '../dominio/soporte-de-faltante.js';

/** Los ajustes en memoria: guardan y cambian de estado igual que la base, y arman su DTO con el kardex en memoria. */
const SIN_APROBACION = { aprobadoEn: null, aprobadoPorNombre: null, autoaprobada: false };

export class AjustesEnMemoria implements RepositorioDeAjustes, ConsultasDeAjustes {
  readonly guardados = new Map<string, AjusteGuardado>();
  readonly bloqueados: string[] = [];
  /** Lo que la aprobación congela de cada línea: su movimiento y si el faltante tenía soporte. */
  private readonly alAprobar = new Map<string, Pick<CostoDeLinea, 'conSoporte' | 'movimientoId'>>();

  constructor(private readonly kardex: KardexEnMemoria) {}

  async agregar(ajuste: AjusteGuardado): Promise<void> {
    this.guardados.set(ajuste.id, structuredClone(ajuste));
  }

  async buscar(id: string, opciones: { bloquear?: boolean } = {}): Promise<AjusteGuardado | null> {
    if (opciones.bloquear) this.bloqueados.push(id);
    const ajuste = this.guardados.get(id);
    return ajuste ? structuredClone(ajuste) : null;
  }

  async aprobar(id: string, cambio: CambioDeEstadoDeAjuste): Promise<void> {
    Object.assign(this.guardados.get(id)!, { estado: 'aprobado', aprobacion: cambio });
  }

  async rechazar(id: string, cambio: CambioDeEstadoDeAjuste): Promise<void> {
    this.guardados.get(id)!.estado = 'rechazado';
    this.motivos.set(id, cambio.motivo ?? '');
  }

  async anular(id: string, cambio: CambioDeEstadoDeAjuste): Promise<void> {
    this.guardados.get(id)!.estado = 'anulado';
    this.motivos.set(id, cambio.motivo ?? '');
  }

  async completarLinea(lineaId: string, costo: CostoDeLinea): Promise<void> {
    const linea = [...this.guardados.values()].flatMap((a) => a.lineas).find((l) => l.id === lineaId)!;
    linea.costoTotal = costo.costoTotal;
    linea.requiereFactura = costo.requiereFactura;
    this.alAprobar.set(lineaId, { conSoporte: costo.conSoporte, movimientoId: costo.movimientoId });
  }

  async ponerSoporte(lineaId: string, archivoId: string | null): Promise<void> {
    [...this.guardados.values()].flatMap((a) => a.lineas).find((l) => l.id === lineaId)!.soporteArchivoId = archivoId;
  }

  async corregirLinea(lineaId: string, cambio: CorreccionDeLinea): Promise<void> {
    const linea = [...this.guardados.values()].flatMap((a) => a.lineas).find((l) => l.id === lineaId)!;
    Object.assign(linea, cambio);
  }

  async lineaPorCompletar(ajusteId: string, lineaId: string): Promise<LineaPorCompletar | null> {
    const linea = this.guardados.get(ajusteId)?.lineas.find((l) => l.id === lineaId);
    if (!linea) return null;
    const { soporteNumero, soporteArchivoId } = linea;
    const congelado = this.alAprobar.get(lineaId) ?? { conSoporte: null, movimientoId: '' };
    return { id: lineaId, soporteNumero, soporteArchivoId, ...congelado };
  }

  async completarSoporte(lineaId: string, soporte: SoporteCompletado): Promise<void> {
    const { soporteNumero, soporteArchivoId } = soporte;
    await this.corregirSoporte(lineaId, { soporteNumero, soporteArchivoId });
    this.alAprobar.get(lineaId)!.conSoporte = true;
  }

  private async corregirSoporte(lineaId: string, cambio: object): Promise<void> {
    const linea = [...this.guardados.values()].flatMap((a) => a.lineas).find((l) => l.id === lineaId)!;
    Object.assign(linea, cambio);
  }

  async documentoDelAjuste(ajusteId: string): Promise<string | null> {
    const documento = [...this.kardex.documentosGuardados.values()].find((d) => d.ajusteId === ajusteId);
    return documento?.id ?? null;
  }

  readonly motivos = new Map<string, string>();

  async listar(filtros: FiltrosDeAjustes): Promise<AjusteDto[]> {
    const todos = await Promise.all([...this.guardados.keys()].map((id) => this.obtener(id)));
    return todos.filter(
      (a) => (!filtros.estado || a.estado === filtros.estado) && (!filtros.bodegaId || a.bodegaId === filtros.bodegaId),
    );
  }

  async obtener(id: string): Promise<AjusteDto> {
    const a = this.guardados.get(id);
    if (!a) throw new RecursoNoEncontrado('El ajuste');
    const lineas = a.lineas.map((l) => this.lineaDto(l));
    return {
      id: a.id,
      numero: a.numero,
      fecha: a.fecha,
      bodegaId: a.bodegaId,
      bodegaNombre: this.kardex.bodegasDelCatalogo.get(a.bodegaId)?.nombre ?? '',
      origen: a.origen,
      conteoId: a.conteoId,
      estado: a.estado,
      observaciones: a.observaciones,
      ...SIN_APROBACION,
      rechazadoEn: null,
      motivoDeRechazo: a.estado === 'rechazado' ? (this.motivos.get(id) ?? null) : null,
      motivoDeAnulacion: a.estado === 'anulado' ? (this.motivos.get(id) ?? null) : null,
      documentoId: await this.documentoDelAjuste(id),
      requiereFactura: lineas.some((l) => l.requiereFactura),
      avisos: [],
      lineas,
    };
  }

  private lineaDto(l: AjusteGuardado['lineas'][number]): LineaDeAjusteDto {
    const articulo = this.kardex.articulosDelCatalogo.get(l.articuloId);
    return {
      id: l.id,
      articuloId: l.articuloId,
      articuloCodigo: articulo?.codigo ?? '',
      articuloNombre: articulo?.nombre ?? '',
      loteId: l.loteId,
      loteCodigo: null,
      cantidad: deDiezmilesimas(l.cantidad),
      unidadBaseNombre: 'Libra',
      causa: l.causa,
      movimientoDeOrigenId: l.movimientoDeOrigenId,
      soporteNumero: l.soporteNumero,
      tieneArchivo: l.soporteArchivoId !== null,
      conSoporte: conSoporteDeLaLinea(l),
      costoTotal: l.costoTotal === null ? null : deCentavosEnteros(l.costoTotal),
      requiereFactura: l.requiereFactura,
      observacion: l.observacion,
    };
  }
}

/** Lo que el kardex en memoria sabe de las salidas que se corrigen y de las entradas que dan el costo a un sobrante. */
export class CorreccionesEnMemoria implements ConsultasDeCorrecciones {
  constructor(private readonly kardex: KardexEnMemoria) {}

  async salida(movimientoId: string): Promise<SalidaCorregible | null> {
    const m = this.kardex.movimientos.find((candidato) => candidato.id === movimientoId);
    const d = m && this.kardex.documentosGuardados.get(m.documentoId);
    if (!m || !d || m.tipo !== 'salida') return null;
    const corregido = this.kardex.movimientos
      .filter((c) => c.vigente && c.tipo === 'entrada' && c.movimientoDeOrigenId === m.id)
      .reduce((suma, c) => suma + c.cantidad, 0n);
    return {
      movimientoId: m.id,
      documentoId: d.id,
      claseDelDocumento: d.clase,
      ...{ articuloId: m.articuloId, loteId: m.loteId, bodegaId: m.bodegaId ?? '' },
      fecha: m.fecha,
      vigente: m.vigente && d.estado === 'vigente',
      cantidad: -m.cantidad,
      costoTotal: -m.costoTotal,
      yaCorregido: corregido,
      destino: d.destino,
      conceptoDeGastoId: d.conceptoDeGastoId,
      localidadId: d.localidadId,
      departamentoId: d.departamentoId,
      activoFijoId: d.activoFijoId,
    };
  }

  async documentoConCorrecciones(documentoId: string): Promise<boolean> {
    const ids = this.kardex.movimientos.filter((m) => m.documentoId === documentoId).map((m) => m.id);
    return this.kardex.movimientos.some(
      (m) => m.vigente && m.tipo === 'entrada' && m.movimientoDeOrigenId && ids.includes(m.movimientoDeOrigenId),
    );
  }

  async entradasDelArticulo(articuloId: string): Promise<EntradaParaSobrante[]> {
    return this.kardex.movimientos
      .filter((m) => m.vigente && m.tipo === 'entrada' && m.articuloId === articuloId)
      .map((m) => ({
        fecha: m.fecha,
        secuencia: m.secuencia,
        origen: this.origenDe(m.documentoId, Boolean(m.movimientoDeOrigenId)),
        cantidad: m.cantidad,
        costoTotal: m.costoTotal,
        repartos: 0n,
      }));
  }

  private origenDe(documentoId: string, conOrigen: boolean): OrigenDeEntrada {
    const d = this.kardex.documentosGuardados.get(documentoId)!;
    if (d.clase === 'recepcion_de_compra') return 'recepcion';
    if (d.clase === 'saldo_inicial') return 'saldo_inicial';
    if (d.clase === 'ajuste') return conOrigen ? 'error_de_registro' : 'sobrante';
    return d.causa === 'donacion_recibida' ? 'donacion' : 'entrada_manual';
  }
}
