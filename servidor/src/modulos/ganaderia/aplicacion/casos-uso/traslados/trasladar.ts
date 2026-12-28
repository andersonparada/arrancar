import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { AnimalesTrasladados } from '../../../dominio/eventos.js';
import { potreroComunDeOrigen } from '../../../dominio/movimiento-de-animales.js';
import { Traslado } from '../../../dominio/traslado.js';
import type { ResultadoDeTraslado, SolicitudDeTraslado } from '../../dto/traslado.dto.js';
import { CORRELATIVO_DE_TRASLADOS, type DependenciasDeTraslados } from './dependencias-de-traslados.js';
import { auditarInstalacionQueSeDeja } from './instalacion-que-se-deja.js';
import { PrepararTraslado, type TrasladoPreparado } from './preparar-traslado.js';
import { TrasladarCabezas } from './trasladar-cabezas.js';

export class Trasladar {
  private readonly preparar: PrepararTraslado;
  private readonly deCabezas: TrasladarCabezas;

  constructor(private readonly dependencias: DependenciasDeTraslados) {
    this.preparar = new PrepararTraslado(dependencias);
    this.deCabezas = new TrasladarCabezas(dependencias);
  }

  /**
   * Mueve animales sueltos o un lote completo (un lote por cabezas, también en parte; ver `TrasladarCabezas`), dentro de la finca (de potrero) o a otra finca de la empresa: cierra la
   * ubicación de cada animal, abre la nueva, copia finca, potrero y lote en el animal y publica un solo evento. Quien
   * traslada necesita alcance sobre las dos fincas; una finca que no ve se trata como inexistente.
   * @throws RecursoNoEncontrado si algún animal, el lote, la finca o el potrero no existen o no se ven.
   * @throws PotreroObligatorio si la empresa pide el potrero y el destino no lo dice.
   * @throws PeriodoCerradoEnGanaderia si el traslado es entre fincas y su fecha cae dentro del cierre de Ganadería.
   * @throws TrasladoInvalido, TrasladoSinAnimales, AnimalesDeVariasFincas, AnimalDadoDeBaja, FechaFutura,
   *   FechaAnteriorALaVigente, ParcelaDeOtraLocalidad, ParcelaInactiva, LoteCerrado o CambioSinEfecto si no cumple.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeTraslado): Promise<ResultadoDeTraslado> {
    const { unidadDeTrabajo, consultas, cierre } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (await this.esDeCabezas(solicitud)) return this.deCabezas.ejecutar(operador, solicitud);
      const preparado = await this.preparar.ejecutar(operador, solicitud);
      if (preparado.clase === 'entre_fincas') await cierre.exigirAbierto(solicitud.fecha);
      const traslado = await this.registrar(operador, { solicitud, preparado });
      if (preparado.clase === 'entre_fincas')
        await auditarInstalacionQueSeDeja(this.dependencias, traslado, preparado.lote);
      await this.mover(traslado, preparado, solicitud);
      await this.publicar(operador, { traslado, preparado });
      return { traslado: await consultas.ficha(traslado.id.valor), avisos: preparado.avisos };
    });
  }

  /** Los lotes por cabezas no mueven animales sino su libro. */
  private async esDeCabezas({ loteId, animalIds }: SolicitudDeTraslado): Promise<boolean> {
    if (loteId === null || animalIds !== null) return false;
    const lote = await this.dependencias.lotes.buscar(Identificador.desde(loteId));
    return lote?.instantanea().manejo === 'por_cabezas';
  }

  /** El traslado se guarda antes de mover a los animales: sus ubicaciones llevan su llave. */
  private async registrar(
    operador: Operador,
    { solicitud, preparado }: { solicitud: SolicitudDeTraslado; preparado: TrasladoPreparado },
  ): Promise<Traslado> {
    const { correlativos, repositorio } = this.dependencias;
    const { numero, anio } = await correlativos.siguiente(CORRELATIVO_DE_TRASLADOS, solicitud.fecha);
    const traslado = Traslado.registrar(Identificador.desde(operador.empresaId), {
      ...solicitud,
      localidadDeOrigenId: preparado.origenId,
      localidadDeDestinoId: solicitud.localidadDeDestinoId,
      cabezas: preparado.animales.length,
      numero,
      anioDeNumero: anio,
    });
    await repositorio.agregar(traslado);
    return traslado;
  }

  private mover(traslado: Traslado, preparado: TrasladoPreparado, solicitud: SolicitudDeTraslado): Promise<void> {
    const entreFincas = preparado.clase === 'entre_fincas';
    return this.dependencias.movimientos.reubicar(
      preparado.animales.map((animal) => animal.id),
      {
        fecha: solicitud.fecha,
        localidadId: solicitud.localidadDeDestinoId,
        parcelaId: solicitud.parcelaDeDestinoId,
        trasladoId: traslado.id.valor,
        loteQueSeMueve: entreFincas ? (solicitud.loteId ?? null) : null,
        sacarDelLote: entreFincas && solicitud.loteId === null,
      },
    );
  }

  /** Anuncia el traslado dentro de la unidad de trabajo: si se deshace, el evento tampoco queda. */
  private publicar(
    operador: Operador,
    { traslado, preparado }: { traslado: Traslado; preparado: TrasladoPreparado },
  ): Promise<void> {
    const { id, fecha, localidadDeOrigenId, localidadDeDestinoId, parcelaDeDestinoId } = traslado.instantanea();
    const parcelaDeOrigen = potreroComunDeOrigen(preparado.animales);
    const evento = new AnimalesTrasladados({
      empresaId: operador.empresaId,
      localidadId: localidadDeDestinoId,
      fecha,
      trasladoId: id.valor,
      origen: { localidadId: localidadDeOrigenId, ...(parcelaDeOrigen ? { parcelaId: parcelaDeOrigen } : {}) },
      destino: { localidadId: localidadDeDestinoId, ...(parcelaDeDestinoId ? { parcelaId: parcelaDeDestinoId } : {}) },
      animales: preparado.animales.map((a) => ({
        animalId: a.id,
        especie: a.especie,
        cabezas: 1,
        categoria: a.categoria,
      })),
    });
    return this.dependencias.publicadorDeEventos.publicar([evento]);
  }
}
