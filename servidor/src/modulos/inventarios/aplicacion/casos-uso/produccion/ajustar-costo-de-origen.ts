import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { planDeAjusteDeCostoDeOrigen } from '../../../dominio/ajuste-de-costo-de-origen.js';
import { DocumentoInvalido } from '../../../dominio/errores-de-kardex.js';
import { EntradasDeOrigenInvalidas } from '../../../dominio/errores-de-venta.js';
import { EmisorDeCostos } from '../../kardex/emisor-de-costos.js';
import { eventoDeCostoAjustado } from '../../kardex/eventos-de-recepciones.js';
import { RegistradorDeDocumento, type ResultadoDeRegistro } from '../../kardex/registrador-de-documento.js';
import type { EntradaDeProduccionDeOrigen } from '../../puertos/consultas-de-produccion.js';
import type { DocumentoGuardado } from '../../puertos/repositorio-de-documentos.js';
import type { DependenciasDeProduccion } from './dependencias-de-produccion.js';

type Orden = OrdenesEntreModulos['inventarios.ajustar_costo_de_origen'];
type Respuesta = Orden['respuesta'];

interface Resultado {
  respuesta: Respuesta;
  eventos: EventoDominio[];
}

/** Las partes que manda el origen, por movimiento; nulas si no las manda. */
function partesDe(orden: Orden['datos']): Map<string, bigint> | null {
  if (!orden.partes) return null;
  const partes = new Map<string, bigint>();
  for (const { movimientoDeEntradaId, montoCentavos } of orden.partes) {
    if (!Number.isSafeInteger(montoCentavos) || partes.has(movimientoDeEntradaId))
      throw new DocumentoInvalido('Las partes del ajuste van en centavos enteros y sin repetir la entrada.');
    partes.set(movimientoDeEntradaId, BigInt(montoCentavos));
  }
  return partes;
}

function montoValido(orden: Orden['datos']): bigint {
  if (orden.base !== 'valor') throw new DocumentoInvalido('El ajuste de costo de origen se reparte por el valor.');
  if (!Number.isSafeInteger(orden.montoCentavos) || orden.montoCentavos === 0) {
    throw new DocumentoInvalido('El monto del ajuste va en centavos enteros y no puede ser cero.');
  }
  return BigInt(orden.montoCentavos);
}

/**
 * La orden `inventarios.ajustar_costo_de_origen` (CU-0a): el cierre de un ciclo reparte la diferencia de costo entre las
 * entradas de producción de sus cosechas. Un monto positivo crea un `costo_adicional` y uno negativo una `rebaja_de_costo`,
 * los dos con origen y repartidos por el valor con el motor de §7.5: lo que sigue en bodega se absorbe y lo ya vendido o
 * consumido va a resultados. Idempotente por origen.
 */
export class AjustarCostoDeOrigen {
  private readonly registrador: RegistradorDeDocumento;

  constructor(private readonly dependencias: DependenciasDeProduccion) {
    this.registrador = new RegistradorDeDocumento(dependencias);
  }

  /**
   * Falla cerrada (S-7): ningún ajuste parcial. Publica `costo_ajustado` (con `moduloDeOrigen`: lo contabiliza el origen) y,
   * si cambió el costo de salidas posteriores, `costo_recalculado`.
   * @throws EntradasDeOrigenInvalidas si alguna entrada no existe, no se ve, no es vigente, no es del módulo o no es de uno
   *   de los `origenDeLasEntradas`.
   * @throws DocumentoInvalido si el monto no es de centavos enteros distintos de cero, la base no es el valor o la fecha
   *   es anterior a alguna entrada.
   * @throws RepartoInvalido si el valor de las entradas suma cero.
   * @throws MesCerrado, FechaAnteriorAlInicio.
   */
  async ejecutar(operador: Operador, orden: Orden['datos']): Promise<Respuesta> {
    const monto = montoValido(orden);
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { respuesta, eventos } = await this.ajustar(operador, orden, monto);
      await publicadorEventos.publicar(eventos);
      return respuesta;
    });
  }

  private async ajustar(operador: Operador, orden: Orden['datos'], monto: bigint): Promise<Resultado> {
    const { almacen, documentos } = this.dependencias;
    const previas = await this.entradasDe(orden);
    await almacen.bloquear(previas.map((entrada) => entrada.articuloId));
    const entradas = await this.entradasDe(orden);
    const clase = monto > 0n ? 'costo_adicional' : 'rebaja_de_costo';
    const existente = await documentos.buscarPorOrigen({
      clase,
      modulo: orden.modulo,
      documentoId: orden.documentoDeOrigenId,
    });
    if (existente) return this.yaAjustado(existente);
    return this.registrarNuevo(operador, { orden, monto, entradas });
  }

  private async yaAjustado(documento: DocumentoGuardado): Promise<Resultado> {
    const movimientos = await this.dependencias.almacen.movimientosDelDocumento(documento.id);
    const { repartos } = await new EmisorDeCostos(this.dependencias).repartosDelDocumento({
      documentoId: documento.id,
      fecha: documento.fecha,
      movimientos,
    });
    return { respuesta: { documentoId: documento.id, repartos }, eventos: [] };
  }

  private async registrarNuevo(
    operador: Operador,
    datos: { orden: Orden['datos']; monto: bigint; entradas: EntradaDeProduccionDeOrigen[] },
  ): Promise<Resultado> {
    const { orden, monto, entradas } = datos;
    const plan = planDeAjusteDeCostoDeOrigen({
      ...orden,
      montoCentavos: monto,
      observaciones: orden.observaciones ?? null,
      entradas,
      partes: partesDe(orden),
    });
    const articulos = await this.articulosDe(entradas);
    const { documento, movimientos, eventosDeRecalculo } = await this.registrador.registrar(operador, {
      plan,
      articulos,
    });
    return this.respuestaDe(operador, { documento, movimientos, articulos, eventosDeRecalculo });
  }

  private async respuestaDe(
    operador: Operador,
    registro: Pick<ResultadoDeRegistro, 'documento' | 'movimientos' | 'eventosDeRecalculo'> & {
      articulos: Awaited<ReturnType<AjustarCostoDeOrigen['articulosDe']>>;
    },
  ): Promise<Resultado> {
    const { documento, movimientos, articulos, eventosDeRecalculo } = registro;
    const desglose = await new EmisorDeCostos(this.dependencias).ajuste(operador, {
      documentoId: documento.id,
      fecha: documento.fecha,
      movimientos,
    });
    const datosDelEvento = { empresaId: operador.empresaId, documento, movimientos, articulos };
    return {
      respuesta: { documentoId: documento.id, repartos: desglose.repartos as Respuesta['repartos'] },
      eventos: [eventoDeCostoAjustado(datosDelEvento, desglose), ...eventosDeRecalculo],
    };
  }

  private async articulosDe(entradas: readonly EntradaDeProduccionDeOrigen[]) {
    const ids = [...new Set(entradas.map((entrada) => entrada.articuloId))];
    return new Map((await this.dependencias.catalogos.articulos(ids)).map((articulo) => [articulo.id, articulo]));
  }

  /** Las entradas de los documentos pedidos, o error si falta alguno o alguno no es de este origen (S-7). */
  private async entradasDe(orden: Orden['datos']): Promise<EntradaDeProduccionDeOrigen[]> {
    const ids = [...new Set(orden.entradas)];
    const entradas = await this.dependencias.produccion.entradasDeProduccion(ids);
    const vistos = new Set(entradas.map((entrada) => entrada.documentoId));
    const origenes = new Set(orden.origenDeLasEntradas);
    const todasValidas = entradas.every(
      (e) => e.moduloDeOrigen === orden.modulo && origenes.has(e.documentoDeOrigenId),
    );
    if (ids.length === 0 || vistos.size !== ids.length || !todasValidas) throw new EntradasDeOrigenInvalidas();
    return entradas;
  }
}
