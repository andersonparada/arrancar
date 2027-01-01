import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { AjusteDto, FiltrosDeAjustes } from '../aplicacion/dto/ajuste.dto.js';
import { soporteYFacturaDeAjuste, soporteYFacturaDeLinea } from '../aplicacion/dto/soporte-y-factura.dto.js';
import type {
  ConsultasDeAjustes,
  ConsultasDeCorrecciones,
  DatosFiscalesParaIva,
} from '../aplicacion/puertos/entorno-de-ajustes.js';
import type { LineaConFactura } from '../aplicacion/puertos/soporte-y-factura.js';
import {
  costosEnMemoria,
  lineaConFacturaEnMemoria,
  lineaDtoEnMemoria,
  respuestaEnMemoria,
  type ExtrasDeLinea,
} from './costos-de-faltantes-en-memoria.js';
import { repartirEnMemoria } from './dobles-de-mermas.js';
import { FiscalFijo } from './dobles-del-entorno-de-ajustes.js';
import type {
  AjusteGuardado,
  CambioDeEstadoDeAjuste,
  CorreccionDeLinea,
  CostoDeLinea,
  RepartoDeMerma,
  RepositorioDeAjustes,
} from '../aplicacion/puertos/repositorio-de-ajustes.js';
import type { SalidaCorregible } from '../dominio/correccion-de-salida.js';
import type { EntradaParaSobrante, OrigenDeEntrada } from '../dominio/costeo/ultima-entrada.js';
import type { KardexEnMemoria } from './dobles-del-kardex.js';

/** Los ajustes en memoria: guardan y cambian de estado igual que la base, y arman su DTO con el kardex en memoria. */
const SIN_APROBACION = {
  mermas: [],
  aprobadoEn: null,
  aprobadoPorNombre: null,
  autoaprobada: false,
  aprobadoPorElDueno: false,
};

export class AjustesEnMemoria implements RepositorioDeAjustes, ConsultasDeAjustes {
  readonly guardados = new Map<string, AjusteGuardado>();
  readonly bloqueados: string[] = [];
  /** Lo que la línea gana al aprobarse y después: movimiento, soporte y respuesta de la factura. */
  readonly extras = new Map<string, ExtrasDeLinea>();

  constructor(
    private readonly kardex: KardexEnMemoria,
    private readonly fiscal: DatosFiscalesParaIva = new FiscalFijo(),
  ) {}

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
    this.dejar(id, 'rechazado', cambio);
  }

  async anular(id: string, cambio: CambioDeEstadoDeAjuste): Promise<void> {
    this.dejar(id, 'anulado', cambio);
  }

  private dejar(id: string, estado: 'rechazado' | 'anulado', cambio: CambioDeEstadoDeAjuste): void {
    this.guardados.get(id)!.estado = estado;
    this.motivos.set(id, cambio.motivo ?? '');
  }

  async completarLinea(lineaId: string, costo: CostoDeLinea): Promise<void> {
    const linea = [...this.guardados.values()].flatMap((a) => a.lineas).find((l) => l.id === lineaId)!;
    linea.costoTotal = costo.costoTotal;
    linea.requiereFactura = costo.requiereFactura;
    const { conSoporte, movimientoId, origenConSoporte } = costo;
    this.extras.set(lineaId, { conSoporte, movimientoId, origenConSoporte });
  }

  async ponerSoporte(lineaId: string, archivoId: string | null): Promise<void> {
    [...this.guardados.values()].flatMap((a) => a.lineas).find((l) => l.id === lineaId)!.soporteArchivoId = archivoId;
  }

  async repartirMerma(ajusteId: string, reparto: RepartoDeMerma): Promise<void> {
    repartirEnMemoria(this.guardados.get(ajusteId)!, reparto);
  }

  async corregirLinea(destino: { lineaId: string }, cambio: CorreccionDeLinea): Promise<void> {
    const linea = [...this.guardados.values()].flatMap((a) => a.lineas).find((l) => l.id === destino.lineaId)!;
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
    const soporte = await this.soporteDe(a);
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
      requiereFactura: soporte.lineas.some((l) => l.requiereFactura),
      avisos: [],
      ...soporte.delAjuste,
      lineas: soporte.lineas,
    };
  }

  private async soporteDe(a: AjusteGuardado) {
    const facturas = a.lineas.map((l) => this.lineaConFactura(l));
    const regimenDeIva = await this.fiscal.regimenDeIvaEn(a.fecha);
    const contexto = { estadoDelAjuste: a.estado, regimenDeIva, lineas: facturas };
    const costos = await costosEnMemoria(this.kardex, facturas);
    const lineas = a.lineas.map((l, indice) => {
      const costo = l.requiereFactura ? costos.get(l.id) : undefined;
      const respuesta = respuestaEnMemoria(this.extras.get(l.id));
      return {
        ...lineaDtoEnMemoria(l, this.kardex),
        ...soporteYFacturaDeLinea(facturas[indice]!, { ...contexto, costo }, respuesta),
      };
    });
    return { lineas, delAjuste: soporteYFacturaDeAjuste(contexto, lineas) };
  }

  lineaConFactura(linea: AjusteGuardado['lineas'][number]): LineaConFactura {
    return lineaConFacturaEnMemoria(linea, this.extras.get(linea.id));
  }
}

/** Lo que el kardex en memoria sabe de las salidas que se corrigen y de las entradas que dan el costo a un sobrante. */
export class CorreccionesEnMemoria implements ConsultasDeCorrecciones {
  constructor(
    private readonly kardex: KardexEnMemoria,
    private readonly ajustes?: AjustesEnMemoria,
  ) {}

  /** La causa y el soporte del faltante que creó esa salida, si fue un ajuste. */
  private faltanteDe(movimientoId: string) {
    const lineas = [...(this.ajustes?.guardados.values() ?? [])].flatMap((a) => a.lineas);
    const linea = lineas.find((l) => this.ajustes!.extras.get(l.id)?.movimientoId === movimientoId);
    return linea ? { causa: linea.causa, conSoporte: this.ajustes!.extras.get(linea.id)!.conSoporte } : {};
  }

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
      ...this.faltanteDe(m.id),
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
