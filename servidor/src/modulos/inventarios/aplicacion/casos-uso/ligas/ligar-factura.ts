import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { LigaDeOtraPersona } from '../../../dominio/errores-de-ligas.js';
import { EntradaFacturada } from '../../../dominio/eventos-por-facturar.js';
import { fechaDeLaLiga, tramosDeLaLiga } from '../../../dominio/liga-de-factura.js';
import { textoOpcional } from '../../../dominio/plan-de-documento.js';
import type { EntradaParaRepartir } from '../../../dominio/rebaja.js';
import type { LigaDto, SolicitudDeLiga } from '../../dto/liga.dto.js';
import type { EnvioRepetible, LigaGuardada } from '../../puertos/ligas-por-facturar.js';
import { huellaDe } from '../entradas-por-facturar/apoyo.js';
import { CostosSinPermiso } from '../entradas-por-facturar/errores.js';
import { AjustadorDeLaLiga, type AjusteRegistrado } from './ajustar-la-liga.js';
import { exigirDeLaMap, primerDiaAbierto, saldosDe, tomarEntradas } from './apoyo.js';
import { exigirSinOrdenante } from './ordenante.js';
import { ArmadorDeLineas } from './armar-las-lineas.js';
import { RECURSO_DE_LIGAS, type DependenciasDeLigas } from './dependencias.js';
import { LigaYaGuardadaConOtrosDatos } from './errores.js';
import { datosDeLaLiga } from './eventos-de-la-liga.js';
import { dtoDe, exigirMotivo, FinDelEnsayo, type LigaPreparada } from './liga-preparada.js';
import { exigirLigable, exigirLineaLigable, exigirMismoProveedor } from './revisar-la-factura.js';

export interface PedidoDeLiga {
  solicitud: SolicitudDeLiga;
  /** Revisa y calcula todo sin guardar nada. */
  ensayo: boolean;
  verCostos: boolean;
  /** El módulo que la ordena; sin él, la pide una persona desde Inventarios. */
  origen?: string;
}

/** La solicitud y quién la ordena. */
interface PorLigar {
  solicitud: SolicitudDeLiga;
  origen: string | null;
}

interface LoQueSeGuarda {
  proveedorId: string;
  envio: EnvioRepetible;
  ajuste: AjusteRegistrado;
}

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
    const hashDelContenido = huellaDe(pedido.solicitud);
    const envio = { claveDeIdempotencia: pedido.solicitud.claveDeIdempotencia, hashDelContenido };
    try {
      return await this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
        const porLigar = { solicitud: pedido.solicitud, origen: pedido.origen ?? null };
        const liga = (await this.yaLigada(envio)) ?? (await this.ligar(operador, porLigar, envio));
        if (pedido.ensayo) throw new FinDelEnsayo({ ...liga, ligaId: null });
        return liga;
      });
    } catch (error) {
      if (error instanceof FinDelEnsayo) return error.resultado;
      throw error;
    }
  }

  /**
   * Con mala señal la pantalla reintenta: devuelve la liga que ya se guardó con esa clave.
   * @throws LigaYaGuardadaConOtrosDatos si la clave se usó con otro contenido.
   */
  private async yaLigada({ claveDeIdempotencia, hashDelContenido }: EnvioRepetible): Promise<LigaDto | null> {
    const { ligas } = this.dependencias;
    const previa = await ligas.reservarClave(claveDeIdempotencia);
    if (!previa) return null;
    if (previa.hashDelContenido !== hashDelContenido) throw new LigaYaGuardadaConOtrosDatos();
    return dtoDe((await ligas.buscar(previa.ligaId))!, previa);
  }

  private async ligar(operador: Operador, { solicitud, origen }: PorLigar, envio: EnvioRepetible): Promise<LigaDto> {
    const preparada = await this.preparar(operador, solicitud);
    if (!origen) await exigirSinOrdenante(this.dependencias, operador, [...preparada.entradas.keys()]);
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
      moduloDeOrigen: origen,
      renglones: ajuste.renglones,
    };
    await this.guardar(operador, liga, { proveedorId: factura.proveedorId, envio, ajuste });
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

  private async guardar(operador: Operador, liga: LigaGuardada, datosDelEnvio: LoQueSeGuarda): Promise<void> {
    const { proveedorId, envio, ajuste } = datosDelEnvio;
    const { ligas, publicadorEventos, auditoria } = this.dependencias;
    await ligas.agregar(liga, { ...envio, enBodega: ajuste.enBodega, yaSalido: ajuste.yaSalido });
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
