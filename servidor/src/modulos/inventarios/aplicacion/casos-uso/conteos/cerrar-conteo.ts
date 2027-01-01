import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  diferenciasDelConteo,
  exigirEnCurso,
  participantesValidos,
  pendientesDe,
  type DiferenciaDeConteo,
  type LineaContable,
} from '../../../dominio/conteo.js';
import { separarMerma } from '../../../dominio/merma.js';
import { ConteoConPendientes } from '../../../dominio/errores-de-conteo.js';
import { MesCerrado } from '../../../dominio/errores-de-kardex.js';
import { ConteoConPerdidasPorAprobar } from '../../../dominio/errores-de-perdida.js';
import { periodoDe } from '../../kardex/registrador-de-documento.js';
import type { ConteoDto, SolicitudDeCierreDeConteo } from '../../dto/conteo.dto.js';
import type { LineaDeAjusteGuardada } from '../../puertos/repositorio-de-ajustes.js';
import type { ConteoGuardado, LineaDeConteoGuardada } from '../../puertos/repositorio-de-conteos.js';
import { CORRELATIVO_DE_AJUSTES } from '../ajustes/dependencias-de-ajustes.js';
import { buscarConteo, type DependenciasDeConteos } from './dependencias-de-conteos.js';

const claveDe = (linea: Pick<LineaContable, 'articuloId' | 'loteId'>): string =>
  `${linea.articuloId}|${linea.loteId ?? ''}`;

const comoContable = (linea: LineaDeConteoGuardada): LineaContable => ({
  articuloId: linea.articuloId,
  loteId: linea.loteId,
  existenciaTeorica: linea.existenciaTeorica,
  contado: linea.contado,
});

export class CerrarConteo {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /**
   * Cierra el inventario físico (§6.10): compara lo contado de cada línea con su existencia en el momento de contarla
   * (la teórica más lo movido después de congelarla y hasta contarla, cuando la bodega no se bloqueó) y deja las diferencias en un **ajuste por
   * aprobar** con origen `conteo`: faltantes con la causa `sin_causa_exceptuada` (quien aprueba la cambia y adjunta
   * el soporte) y sobrantes con `sobrante`. Lo que nadie contó cuenta como cero, pero solo con `confirmarNoContados`.
   * Sin diferencias no hay ajuste. No mueve el inventario: el ajuste lo mueve al aprobarse.
   * @throws RecursoNoEncontrado si no existe o el usuario no ve su bodega.
   * @throws ConteoNoEnCurso, ConteoConPendientes.
   * @throws MesCerrado si hay diferencias y el mes de la fecha del conteo se cerró mientras se contaba.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeCierreDeConteo): Promise<ConteoDto> {
    const { unidadDeTrabajo, consultasDeConteos } = this.dependencias;
    const participantes = participantesValidos(solicitud.participantes);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conteo = await buscarConteo(this.dependencias, solicitud.conteoId, 'exclusivo');
      exigirEnCurso(conteo.estado);
      await this.exigirSinPerdidasPorAprobar(conteo.bodegaId);
      const lineas = await this.dependencias.conteos.lineas(conteo.id);
      if (pendientesDe(lineas) > 0 && !solicitud.confirmarNoContados) {
        throw new ConteoConPendientes(pendientesDe(lineas));
      }
      await this.cerrar(operador, { conteo, lineas, participantes: participantes ?? conteo.participantes });
      return consultasDeConteos.obtener(conteo.id);
    });
  }

  /** Con el candado de la bodega, para que no se anote una pérdida mientras se cierra. */
  private async exigirSinPerdidasPorAprobar(bodegaId: string): Promise<void> {
    const { conteos } = this.dependencias;
    await conteos.bloquearLaBodega(bodegaId);
    if (await conteos.hayPerdidasPorAprobar(bodegaId)) throw new ConteoConPerdidasPorAprobar();
  }

  private async cerrar(
    operador: Operador,
    datos: { conteo: ConteoGuardado; lineas: LineaDeConteoGuardada[]; participantes: string | null },
  ): Promise<void> {
    const { conteo, lineas, participantes } = datos;
    const ahora = new Date();
    const existentes = await this.dependencias.conteos.existenciaDeLasLineas(conteo.id, ahora);
    const mapa = new Map(existentes.map((existencia) => [claveDe(existencia), existencia.cantidad]));
    const alCerrar = (linea: Pick<LineaContable, 'articuloId' | 'loteId'>) => mapa.get(claveDe(linea)) ?? 0n;
    const diferencias = diferenciasDelConteo(lineas.map(comoContable), alCerrar);
    if (diferencias.length > 0) await this.exigirMesAbierto(conteo.fecha);
    await this.dependencias.conteos.cerrar(conteo.id, {
      usuarioId: operador.usuarioId,
      ahora,
      participantes,
      lineas: lineas.map((linea) => ({ ...linea, existenciaAlCerrar: alCerrar(linea) })),
    });
    // Después de cerrar: la merma mira las existencias de cierre que acaban de quedar guardadas.
    if (diferencias.length > 0) await this.crearAjuste(operador, { conteo, diferencias });
  }

  /** El ajuste nace con la fecha del acta: si ese mes se cerró mientras se contaba, no se podría aprobar. */
  private async exigirMesAbierto(fecha: string): Promise<void> {
    if (await this.dependencias.cierres.estaCerrado(periodoDe(fecha))) throw new MesCerrado(periodoDe(fecha));
  }

  /** El ajuste por aprobar del conteo: lleva la fecha del acta y queda ligado a él (`origen = 'conteo'`). */
  private async crearAjuste(
    operador: Operador,
    datos: { conteo: ConteoGuardado; diferencias: readonly DiferenciaDeConteo[] },
  ): Promise<void> {
    const { correlativos, ajustes, mermas } = this.dependencias;
    const { conteo, diferencias } = datos;
    const { numero } = await correlativos.siguiente(CORRELATIVO_DE_AJUSTES, conteo.fecha);
    const { calculos, permitido } = await mermas.alCerrar(conteo.id, conteo.fecha);
    const id = randomUUID();
    await ajustes.agregar({
      id,
      numero,
      fecha: conteo.fecha,
      bodegaId: conteo.bodegaId,
      origen: 'conteo',
      conteoId: conteo.id,
      estado: 'por_aprobar',
      creadoPor: operador.usuarioId,
      observaciones: `Inventario físico n.º ${conteo.numero}`,
      lineas: separarMerma(diferencias, permitido).map(lineaDeAjuste),
    });
    await mermas.repositorio.guardar(id, calculos);
  }
}

/** Una diferencia del conteo como línea del ajuste: sin soporte ni costo, que pone quien aprueba. */
const lineaDeAjuste = (diferencia: DiferenciaDeConteo, indice: number): LineaDeAjusteGuardada => ({
  id: randomUUID(),
  orden: indice + 1,
  articuloId: diferencia.articuloId,
  loteId: diferencia.loteId,
  cantidad: diferencia.cantidad,
  causa: diferencia.causa,
  movimientoDeOrigenId: null,
  soporteNumero: null,
  soporteArchivoId: null,
  soporteFecha: null,
  costoTotal: null,
  requiereFactura: false,
  observacion: null,
});
