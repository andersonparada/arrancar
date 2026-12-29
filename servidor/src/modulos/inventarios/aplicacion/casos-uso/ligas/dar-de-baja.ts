import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { tramoDeBaja, type TramoDeBaja } from '../../../dominio/baja-por-facturar.js';
import type { SaldoDeEntrada } from '../../../dominio/devolucion-por-facturar.js';
import { BajaDeLoPropio, BajaInvalida, HayFacturaPendiente } from '../../../dominio/errores-de-ligas.js';
import { DocumentoYaAnulado } from '../../../dominio/errores-de-kardex.js';
import { textoObligatorio } from '../../../dominio/plan-de-documento.js';
import type { SolicitudDeBaja } from '../../dto/liga.dto.js';
import { ResolutorDeRenglones } from '../../kardex/resolutor-de-renglones.js';
import type { BajaGuardada, EnvioRepetible } from '../../puertos/ligas-por-facturar.js';
import type { DocumentoGuardado } from '../../puertos/repositorio-de-documentos.js';
import { huellaDe, tomarEntrada } from '../entradas-por-facturar/apoyo.js';
import { CostosSinPermiso } from '../entradas-por-facturar/errores.js';
import { exigirDeLaMap, exigirMesAbierto, saldosDe } from './apoyo.js';
import { AsentadorDeBajas } from './asentar-la-baja.js';
import { RECURSO_DE_BAJAS, type DependenciasDeLigas } from './dependencias.js';
import { BajaYaGuardadaConOtrosDatos } from './errores.js';

export interface PedidoDeBaja {
  documentoId: string;
  solicitud: SolicitudDeBaja;
  verCostos: boolean;
}

export class DarDeBaja {
  private readonly resolutor: ResolutorDeRenglones;
  private readonly asentador: AsentadorDeBajas;

  constructor(private readonly dependencias: DependenciasDeLigas) {
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
    this.asentador = new AsentadorDeBajas(dependencias);
  }

  /**
   * Quita de «por facturar» lo que nunca se facturará (§7), con motivo y soporte. La bonificación además baja el costo.
   * @throws HayFacturaPendiente, BajaDeLoPropio, BajaInvalida, DevolucionMayorQueLoPorFacturar, MesCerrado.
   */
  async ejecutar(operador: Operador, { documentoId, solicitud, verCostos }: PedidoDeBaja): Promise<void> {
    if (!verCostos) throw new CostosSinPermiso();
    const motivo = textoObligatorio(solicitud.motivo, 'Motivo', 300);
    const soporte = textoObligatorio(solicitud.soporte, 'Soporte', 150);
    const envio = {
      claveDeIdempotencia: solicitud.claveDeIdempotencia,
      hashDelContenido: huellaDe({ ...solicitud, ...{ documentoId } }),
    };
    await this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      if (await this.yaSeDio(envio)) return;
      const entrada = await this.entrada(operador, documentoId, solicitud.fecha);
      const anterior = await this.dependencias.consultasPorFacturar.obtener(entrada.id);
      for (const tramo of await this.tramos(entrada.id, solicitud)) {
        const { claseDeBaja, fecha } = solicitud;
        const baja: BajaGuardada = {
          ...{ id: randomUUID(), movimientoId: tramo.saldo.movimientoId, cantidad: tramo.cantidad },
          ...{ monto: tramo.monto, claseDeBaja, motivo, soporte, fecha, vigente: true },
          ...{ documentoDeAjusteId: null, ...envio },
        };
        const proveedorId = entrada.proveedorId!;
        await this.asentador.asentar(operador, { baja, tramo, entradaId: entrada.id, proveedorId });
      }
      await this.auditar(entrada.id, anterior, `${motivo} (soporte: ${soporte})`);
    });
  }

  /** @throws BajaYaGuardadaConOtrosDatos si la clave se usó con otro contenido. */
  private async yaSeDio({ claveDeIdempotencia, hashDelContenido }: EnvioRepetible): Promise<boolean> {
    const previa = await this.dependencias.bajas.reservarClave(claveDeIdempotencia);
    if (previa === null) return false;
    if (previa !== hashDelContenido) throw new BajaYaGuardadaConOtrosDatos();
    return true;
  }

  private async auditar(entradaId: string, anterior: object, motivo: string): Promise<void> {
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_BAJAS,
      registroId: entradaId,
      accion: 'descartar',
      anterior: { ...anterior },
      motivo: motivo.slice(0, 300),
    });
  }

  private async entrada(operador: Operador, documentoId: string, fecha: string): Promise<DocumentoGuardado> {
    const entrada = await tomarEntrada(this.dependencias, documentoId);
    if (entrada.estado === 'anulado') throw new DocumentoYaAnulado();
    await this.exigirDeOtro(operador, entrada.id);
    if (await this.dependencias.bajas.hayFacturaPendiente(entrada.proveedorId!)) throw new HayFacturaPendiente();
    const hoy = await this.dependencias.reloj.hoy(operador);
    if (fecha > hoy || fecha < entrada.fecha)
      throw new BajaInvalida('La fecha de la baja va entre la de la entrada y hoy.');
    await exigirMesAbierto(this.dependencias, operador, fecha);
    return entrada;
  }

  private async exigirDeOtro(operador: Operador, entradaId: string): Promise<void> {
    const { aprobarLoPropio, requiereAprobacion } = await this.dependencias.politicaDeAjustes.paraEmpresa(operador);
    if (aprobarLoPropio || !requiereAprobacion) return;
    if ((await this.dependencias.ligas.creadorDe(entradaId)) === operador.usuarioId) throw new BajaDeLoPropio();
  }

  /** Lo que se quita de cada movimiento, con el artículo ya bloqueado y los saldos releídos. */
  private async tramos(entradaId: string, { renglones }: SolicitudDeBaja): Promise<TramoDeBaja[]> {
    const antes = await saldosDe(this.dependencias, [entradaId]);
    await this.dependencias.almacen.bloquear([...antes.values()].map((saldo) => saldo.articuloId));
    const saldos = await saldosDe(this.dependencias, [entradaId]);
    const pedidos = renglones.map((renglon) => ({
      ...renglon,
      saldo: exigirDeLaMap(saldos, renglon.movimientoDeEntradaId, 'El renglón de la entrada'),
    }));
    const enBase = await this.resolutor.enUnidadBase(
      pedidos.map(({ saldo, cantidad, unidadId }) => ({ articuloId: saldo.articuloId, cantidad, unidadId })),
      true,
    );
    return this.encadenados(pedidos.map(({ saldo }, i) => ({ saldo, cantidad: enBase[i]!.cantidad })));
  }

  /** Dos renglones del mismo movimiento van sumando. */
  private encadenados(pedidos: { saldo: SaldoDeEntrada; cantidad: bigint }[]): TramoDeBaja[] {
    if (pedidos.some(({ cantidad }) => cantidad <= 0n))
      throw new BajaInvalida('La cantidad de cada renglón debe ser mayor que cero.');
    const saldos = new Map<string, SaldoDeEntrada>();
    return pedidos.map(({ saldo: leido, cantidad }) => {
      const saldo = saldos.get(leido.movimientoId) ?? leido;
      const tramo = tramoDeBaja(saldo, cantidad);
      const { deBaja, costoQuitado } = saldo;
      saldos.set(saldo.movimientoId, { ...saldo, deBaja: deBaja + cantidad, costoQuitado: costoQuitado + tramo.monto });
      return tramo;
    });
  }
}
