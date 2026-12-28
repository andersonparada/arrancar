import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { LoteFueraDeLaVista } from '../../../dominio/errores-de-movimientos.js';
import { LocalidadFueraDeAlcance, TrasladoNoEsElUltimo } from '../../../dominio/errores-de-traslados.js';
import type { Traslado } from '../../../dominio/traslado.js';
import type { FichaDeTrasladoDto, SolicitudDeAnulacionDeTraslado } from '../../dto/traslado.dto.js';
import type { UbicacionDeTraslado } from '../../puertos/movimientos-del-hato.js';
import { anularCabezasDelTraslado } from './anular-cabezas-del-traslado.js';
import { auditarInstalacionQueSeDeja } from './instalacion-que-se-deja.js';
import { trasladoExistente, type DependenciasDeTraslados } from './dependencias-de-traslados.js';

interface Anulacion {
  trasladoId: string;
  solicitud: SolicitudDeAnulacionDeTraslado;
}

export class AnularTraslado {
  constructor(private readonly dependencias: DependenciasDeTraslados) {}

  /**
   * Anula solo el último traslado de cada animal: borra las ubicaciones que creó, reabre las anteriores y deja a cada
   * animal otra vez en su finca y su potrero. Queda en la auditoría con el traslado y sus animales. Quien anula
   * necesita alcance sobre las dos fincas.
   * @throws RecursoNoEncontrado si el traslado no existe o no se ve.
   * @throws PeriodoCerradoEnGanaderia si el traslado es entre fincas y su fecha cae dentro del cierre de Ganadería.
   * @throws LocalidadFueraDeAlcance si el operador ve una sola de las dos fincas.
   * @throws CambioSinEfecto si ya estaba anulado; MotivoMuyCorto si el motivo no sirve.
   * @throws LoteFueraDeLaVista si es de cabezas y alguno de sus lotes está en una finca que el operador no ve.
   * @throws TrasladoNoEsElUltimo si después hubo otro movimiento de alguno de sus animales.
   */
  ejecutar(operador: Operador, { trasladoId, solicitud }: Anulacion): Promise<FichaDeTrasladoDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, cierre } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const traslado = await trasladoExistente(repositorio, trasladoId);
      const anterior = await consultas.ficha(trasladoId);
      if (anterior.clase === 'entre_fincas') await cierre.exigirAbierto(anterior.fecha);
      const anulacion = { por: operador.usuarioId, en: new Date(), motivo: solicitud.motivo };
      traslado.anular(anulacion);
      if (!(await repositorio.guardar(traslado)))
        throw new LocalidadFueraDeAlcance('Para anular un traslado necesita acceso a sus dos fincas.');
      if (!(await anularCabezasDelTraslado(this.dependencias, traslado, anulacion))) await this.restituir(traslado);
      const { motivoDeAnulacion: motivo } = traslado.instantanea();
      await auditoria.registrar({
        recurso: 'ganaderia.traslados',
        registroId: trasladoId,
        accion: 'anular',
        anterior,
        motivo,
      });
      return consultas.ficha(trasladoId);
    });
  }

  /** Solo se deshace si cada animal sigue donde lo dejó el traslado; si el lote viajó, solo con sus mismos animales. */
  private async restituir(traslado: Traslado): Promise<void> {
    const { restituciones } = this.dependencias;
    const { id, fecha, loteId, localidadDeOrigenId, cabezas } = traslado.instantanea();
    const ubicaciones = await restituciones.ubicacionesDelTraslado(id.valor);
    // Sin ubicaciones ni filas del libro a la vista y con lote, es de cabezas y sus lotes ya no se ven. Un traslado de
    // animales sueltos sin ubicaciones a la vista es uno cuyos animales ya se fueron a otra parte.
    if (ubicaciones.length === 0 && loteId !== null) throw new LoteFueraDeLaVista();
    if (ubicaciones.length !== cabezas || ubicaciones.some((ubicacion) => ubicacion.hasta !== null))
      throw new TrasladoNoEsElUltimo('Después de este traslado hubo otro movimiento de alguno de sus animales.');
    exigirSinLotesDeOtraFinca(ubicaciones, { loteId, localidadDeOrigenId });
    const loteQueSeMovio = loteId === null ? null : { loteId, localidadDeOrigenId };
    if (loteQueSeMovio === null) await this.exigirLotesDondeVolver(id.valor);
    else {
      await this.exigirLoteSinNovedades(loteQueSeMovio.loteId, ubicaciones);
      if (traslado.instantanea().clase === 'entre_fincas')
        await this.anotarInstalacion(traslado, loteQueSeMovio.loteId);
    }
    await restituciones.restituir({ trasladoId: id.valor, fecha, loteQueSeMovio });
  }

  /** El lote que regresa deja la instalación que le hayan puesto en la otra finca. */
  private async anotarInstalacion(traslado: Traslado, loteId: string): Promise<void> {
    const lote = await this.dependencias.lotes.buscar(Identificador.desde(loteId));
    await auditarInstalacionQueSeDeja(this.dependencias, traslado, lote);
  }

  /** Los animales sueltos vuelven a su lote: si ese lote se cerró o ya no está en su finca, no hay a dónde. */
  private async exigirLotesDondeVolver(trasladoId: string): Promise<void> {
    const salidas = await this.dependencias.restituciones.salidasDeLote(trasladoId);
    const sinLugar = salidas.some((s) => !s.loteAbierto || s.loteLocalidadId !== s.localidadDeOrigenId);
    if (sinLugar)
      throw new TrasladoNoEsElUltimo('Un animal salió de su lote con este traslado y el lote ya no puede recibirlo.');
  }

  /** Si entraron animales al lote después del traslado, devolverlo a su finca los dejaría en otra. */
  private async exigirLoteSinNovedades(loteId: string, ubicaciones: { animalId: string }[]): Promise<void> {
    const delTraslado = new Set(ubicaciones.map((ubicacion) => ubicacion.animalId));
    const enElLote = await this.dependencias.movimientos.animalesDelLote(loteId);
    if (enElLote.some((animal) => !delTraslado.has(animal.id)))
      throw new TrasladoNoEsElUltimo('Después de este traslado entraron otros animales al lote.');
  }
}

/** Un animal que entró después a un lote de otra finca no puede volver a la suya sin romper su lote. */
function exigirSinLotesDeOtraFinca(
  ubicaciones: UbicacionDeTraslado[],
  { loteId, localidadDeOrigenId }: { loteId: string | null; localidadDeOrigenId: string },
): void {
  const enLoteAjeno = ubicaciones.some(
    (u) => u.loteId !== null && u.loteId !== loteId && u.loteLocalidadId !== localidadDeOrigenId,
  );
  if (enLoteAjeno)
    throw new TrasladoNoEsElUltimo('Después de este traslado un animal entró a un lote de la finca de destino.');
}
