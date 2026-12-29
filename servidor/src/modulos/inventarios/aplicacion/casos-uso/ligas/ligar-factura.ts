import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavosEnteros, deDiezmilesimas } from '../../../dominio/decimales.js';
import { DiferenciaPideMotivo, LigaDeOtraPersona } from '../../../dominio/errores-de-ligas.js';
import { EntradaFacturada } from '../../../dominio/eventos-por-facturar.js';
import type { LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import {
  diferenciaPideMotivo,
  fechaDeLaLiga,
  tramosDeLaLiga,
  type TramoLigado,
} from '../../../dominio/liga-de-factura.js';
import { textoOpcional } from '../../../dominio/plan-de-documento.js';
import type { EntradaParaRepartir } from '../../../dominio/rebaja.js';
import type { LigaDto, SolicitudDeLiga } from '../../dto/liga.dto.js';
import type { DocumentoPorLigar, LigaGuardada } from '../../puertos/ligas-por-facturar.js';
import type { DocumentoGuardado } from '../../puertos/repositorio-de-documentos.js';
import { CostosSinPermiso } from '../entradas-por-facturar/errores.js';
import { AjustadorDeLaLiga, type AjusteRegistrado } from './ajustar-la-liga.js';
import { exigirDeLaMap, primerDiaAbierto, saldosDe, tomarEntradas } from './apoyo.js';
import { ArmadorDeLineas } from './armar-las-lineas.js';
import { RECURSO_DE_LIGAS, type DependenciasDeLigas } from './dependencias.js';
import { datosDeLaLiga } from './eventos-de-la-liga.js';
import { exigirLigable, exigirLineaLigable, exigirMismoProveedor } from './revisar-la-factura.js';

export interface PedidoDeLiga {
  solicitud: SolicitudDeLiga;
  /** Revisa y calcula todo sin guardar nada. */
  ensayo: boolean;
  verCostos: boolean;
}

/** Deshace la unidad de trabajo del ensayo y lleva fuera lo que habría quedado. */
class FinDelEnsayo extends Error {
  constructor(readonly resultado: LigaDto) {
    super('ensayo');
  }
}

interface LigaPreparada {
  factura: DocumentoPorLigar;
  lineas: Map<string, LineaDeCompra>;
  entradas: Map<string, DocumentoGuardado>;
  tramos: TramoLigado[];
}

function exigirMotivo({ tramos, lineas }: LigaPreparada, motivo: string | null): void {
  if (motivo) return;
  for (const linea of lineas.values()) {
    const deLaLinea = tramos.filter((tramo) => tramo.lineaId === linea.lineaId);
    const recibido = deLaLinea.reduce((suma, tramo) => suma + tramo.costoRecibido, 0n);
    const facturado = deLaLinea.reduce((suma, tramo) => suma + tramo.costoFacturado, 0n);
    if (diferenciaPideMotivo(recibido, facturado))
      throw new DiferenciaPideMotivo({
        numeroDeLinea: linea.numeroDeLinea,
        recibido: deCentavosEnteros(recibido),
        facturado: deCentavosEnteros(facturado),
      });
  }
}

const dtoDe = (liga: LigaGuardada, ajuste: AjusteRegistrado): LigaDto => ({
  ligaId: liga.id,
  documentoDeCompraId: liga.documentoDeCompraId,
  fecha: liga.fecha,
  renglones: liga.renglones.map((renglon) => ({
    ...{ entradaId: renglon.entradaId, movimientoId: renglon.movimientoId, lineaId: renglon.lineaId },
    cantidad: deDiezmilesimas(renglon.cantidad),
    costoRecibido: deCentavosEnteros(renglon.costoRecibido),
    costoFacturado: deCentavosEnteros(renglon.costoFacturado),
  })),
  ajuste: { enBodega: deCentavosEnteros(ajuste.enBodega), yaSalido: deCentavosEnteros(ajuste.yaSalido) },
  avisos: [],
});

export class LigarFactura {
  private readonly armador: ArmadorDeLineas;
  private readonly ajustador: AjustadorDeLaLiga;

  constructor(private readonly dependencias: DependenciasDeLigas) {
    this.armador = new ArmadorDeLineas(dependencias);
    this.ajustador = new AjustadorDeLaLiga(dependencias);
  }

  /**
   * Liga una factura, recibo o factura especial ya registrados a lo que llegó antes (§7): lo recibido sale de «por
   * facturar» y la diferencia de precio va a donde esté la mercadería.
   * @throws FacturaDeUnRecibo, DocumentoQueNoSeLiga, LineaQueNoSeLiga, ProveedorDistinto, NadaPorLigar,
   *   DiferenciaPideMotivo, LigaDeOtraPersona, MesCerrado, RecursoNoEncontrado.
   */
  async ejecutar(operador: Operador, pedido: PedidoDeLiga): Promise<LigaDto> {
    if (!pedido.verCostos) throw new CostosSinPermiso();
    try {
      return await this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
        const liga = await this.ligar(operador, pedido.solicitud);
        if (pedido.ensayo) throw new FinDelEnsayo({ ...liga, ligaId: null });
        return liga;
      });
    } catch (error) {
      if (error instanceof FinDelEnsayo) return error.resultado;
      throw error;
    }
  }

  private async ligar(operador: Operador, solicitud: SolicitudDeLiga): Promise<LigaDto> {
    const preparada = await this.preparar(operador, solicitud);
    const motivo = textoOpcional(solicitud.motivoDeLaDiferencia, 'Motivo', 300);
    exigirMotivo(preparada, motivo);
    const { factura, entradas, tramos, lineas } = preparada;
    const fechas = [...entradas.values()].map((entrada) => entrada.fecha);
    const desde = fechaDeLaLiga(factura.fechaContable, fechas);
    const fecha = await primerDiaAbierto(this.dependencias, operador, desde);
    const ajuste = await this.ajustador.ajustar(operador, {
      ...{ tramos, lineas, fecha, documentoDeCompraId: factura.id },
      entradas: await this.paraRepartir(entradas.keys()),
      observaciones: `Diferencia al ligar el documento ${factura.etiqueta}`,
    });
    const liga: LigaGuardada = {
      ...{ id: randomUUID(), documentoDeCompraId: factura.id, fecha, estado: 'vigente' as const },
      motivoDeLaDiferencia: motivo,
      renglones: ajuste.renglones,
    };
    await this.guardar(operador, liga, factura.proveedorId);
    return dtoDe(liga, ajuste);
  }

  private async preparar(operador: Operador, solicitud: SolicitudDeLiga): Promise<LigaPreparada> {
    const { ligas, lineas, almacen } = this.dependencias;
    const factura = exigirLigable(await ligas.documento(solicitud.documentoDeCompraId));
    const lineaIds = [...new Set(solicitud.lineas.map((l) => l.lineaId))];
    await lineas.bloquear(lineaIds);
    const leidas = new Map((await lineas.buscar(lineaIds)).map((linea) => [linea.lineaId, linea]));
    for (const id of lineaIds) exigirLineaLigable(leidas.get(id), factura.id);
    const movimientos = solicitud.lineas.flatMap((l) => l.entradas.map((e) => e.movimientoId));
    const entradaDe = await ligas.entradasDe(movimientos);
    const ids = movimientos.map((id) => exigirDeLaMap(entradaDe, id, 'La entrada').entradaId);
    const entradas = await tomarEntradas(this.dependencias, ids);
    exigirMismoProveedor(factura, entradas.values());
    await this.exigirOtraPersona(operador, entradas.keys());
    const antes = await saldosDe(this.dependencias, entradas.keys());
    await almacen.bloquear([...antes.values()].map((saldo) => saldo.articuloId));
    const saldos = await saldosDe(this.dependencias, entradas.keys());
    const datos = { solicitadas: solicitud.lineas, lineas: leidas, saldos, entradaDe };
    const tramos = tramosDeLaLiga(await this.armador.armar(datos));
    return { factura, lineas: leidas, entradas, tramos };
  }

  private async exigirOtraPersona(operador: Operador, entradaIds: Iterable<string>): Promise<void> {
    if (!(await this.dependencias.politicaDeLigas.exigeOtraPersona(operador))) return;
    for (const id of entradaIds)
      if ((await this.dependencias.ligas.creadorDe(id)) === operador.usuarioId) throw new LigaDeOtraPersona();
  }

  /** Los movimientos de las entradas como los reparte un costo: su cantidad, su costo y su fecha. */
  private async paraRepartir(entradaIds: Iterable<string>): Promise<Map<string, EntradaParaRepartir>> {
    const { almacen } = this.dependencias;
    const entradas = new Map<string, EntradaParaRepartir>();
    for (const id of entradaIds)
      for (const m of await almacen.movimientosDelDocumento(id))
        entradas.set(m.id, {
          ...{ movimientoId: m.id, articuloId: m.articuloId, fecha: m.fecha },
          cantidad: m.cantidad,
          costoTotal: m.costoTotal,
        });
    return entradas;
  }

  private async guardar(operador: Operador, liga: LigaGuardada, proveedorId: string): Promise<void> {
    const { ligas, publicadorEventos, auditoria } = this.dependencias;
    await ligas.agregar(liga);
    await publicadorEventos.publicar([new EntradaFacturada(datosDeLaLiga(operador, liga, proveedorId))]);
    const datos = datosDeLaLiga(operador, liga, proveedorId);
    await auditoria.registrar({
      recurso: RECURSO_DE_LIGAS,
      registroId: liga.id,
      accion: 'asignar',
      anterior: { ...datos },
      motivo: liga.motivoDeLaDiferencia ?? 'Se ligó la factura',
    });
  }
}
