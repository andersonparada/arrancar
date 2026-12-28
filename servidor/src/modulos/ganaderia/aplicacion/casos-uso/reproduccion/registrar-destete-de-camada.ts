import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Animal } from '../../../dominio/animal.js';
import { DesteteDeCamada, exigirDatosDeDestete, type PasoDelDestete } from '../../../dominio/destete-de-camada.js';
import { CamadaDestetada, CamadaInvalida } from '../../../dominio/errores-de-reproduccion.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import type { Lote } from '../../../dominio/lote.js';
import type { Parto } from '../../../dominio/parto.js';
import { mismoDueno } from '../../../dominio/propiedad.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import type { DesteteDeCamadaRegistradoDto, SolicitudDeDesteteDeCamada } from '../../dto/destete-de-camada.dto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { anotarPaso } from '../movimientos-de-lote/anotar-paso.js';
import { lotesBloqueados } from '../movimientos-de-lote/libro-del-lote.js';
import { partoExistente, type DependenciasDeCamada } from './dependencias-de-reproduccion.js';
import { idDelReintento } from './preparar-evento-de-hembra.js';

interface Destete {
  parto: Parto;
  madre: Animal;
  solicitud: SolicitudDeDesteteDeCamada;
}

const SIN_PASO: PasoDelDestete = { loteDeOrigenId: null, loteDeDestinoId: null, parId: null };

export class RegistrarDesteteDeCamada {
  constructor(private readonly dependencias: DependenciasDeCamada) {}

  /**
   * Desteta la camada de una cerda (una vez por parto): pasa los lechones a `destetado`, en el mismo lote o en otro, con
   * sus retiros. Con cero cierra la camada diciendo por qué. La cerda puede haber muerto o salido del hato. Destetar más
   * de lo que parió se acepta: manda el saldo del lote. Con `claveDeCaptura`, repetir devuelve lo ya guardado.
   * @throws RecursoNoEncontrado si el parto o un lote no existen o el operador no los ve.
   * @throws CamadaDestetada si ya hay un destete vigente; CamadaInvalida si el parto no dejó camada, la fecha es
   *   anterior a él, la cerda está en otra finca o los datos no cuadran.
   * @throws FechaFutura, PeriodoCerradoEnGanaderia, LoteCerrado, MovimientoInvalido, AnteriorAUnTraslado,
   *   SaldoDeLoteInsuficiente, PasoAntesDeUnaAplicacion, PasoSinRetiro o ClaveDeCapturaReutilizada.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeDesteteDeCamada): Promise<DesteteDeCamadaRegistradoDto> {
    const { unidadDeTrabajo, partos, animales } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // El parto se bloquea antes que los lotes: destetar y anular el parto esperan turno.
      await partos.bloquear(solicitud.partoId);
      const parto = await partoExistente(partos, solicitud.partoId);
      const previo = await this.reintento(operador, solicitud);
      if (previo) return this.resultado(previo, { parto, repetido: true });
      const madre = await animalExistente(animales, parto.instantanea().madreId);
      return this.anotar(operador, { parto, madre, solicitud });
    });
  }

  private async anotar(operador: Operador, destete: Destete): Promise<DesteteDeCamadaRegistradoDto> {
    const { destetes, hato } = this.dependencias;
    const { parto, madre, solicitud } = destete;
    await this.exigirCamadaPorDestetar(parto);
    exigirDatosDeDestete(solicitud);
    exigirFechaNoFutura(solicitud.fecha, await hato.reloj.hoy(operador), 'Fecha del destete');
    if (solicitud.fecha < parto.instantanea().fecha)
      throw new CamadaInvalida('El destete no puede ser anterior al parto.');
    await hato.cierre.exigirAbierto(solicitud.fecha);
    const paso = solicitud.cabezas === 0 ? SIN_PASO : await this.pasarLechones(operador, destete);
    const { fecha, cabezas, pesoTotalKg, sinDestetados, claveDeCaptura } = solicitud;
    const nuevo = DesteteDeCamada.registrar(Identificador.desde(operador.empresaId), {
      ...{ fecha, cabezas, pesoTotalKg, sinDestetados, claveDeCaptura, ...paso },
      ...{ madreId: madre.id.valor, partoId: parto.id.valor },
    });
    if (!(await destetes.agregar(nuevo))) throw new ClaveDeCapturaReutilizada();
    return this.resultado(nuevo.id.valor, { parto, repetido: false });
  }

  private async exigirCamadaPorDestetar(parto: Parto): Promise<void> {
    const { estado, loteDeCriasId } = parto.instantanea();
    if (estado !== 'vigente' || loteDeCriasId === null)
      throw new CamadaInvalida('Ese parto no dejó una camada por destetar.');
    if (await this.dependencias.destetes.vigenteDelParto(parto.id.valor))
      throw new CamadaDestetada('Esa camada ya está destetada.');
  }

  private async pasarLechones(operador: Operador, { parto, madre, solicitud }: Destete): Promise<PasoDelDestete> {
    const origenId = solicitud.loteDeOrigenId ?? parto.instantanea().loteDeCriasId!;
    const destinoId = solicitud.loteDeDestinoId ?? origenId;
    const [origen, destino] = await lotesBloqueados(this.dependencias, [origenId, destinoId]);
    this.exigirLoteDeLaCerda(origen!, madre);
    if (origenId !== parto.instantanea().loteDeCriasId) await this.exigirDuenoDeLaCerda(origen!, madre);
    const { fecha, cabezas } = solicitud;
    const parId = await anotarPaso(
      operador,
      { ...this.dependencias, cierre: this.dependencias.hato.cierre },
      {
        ...{ origen: origen!, destino: destino!, fecha, cabezas, partoId: parto.id.valor },
        ...{ categoria: 'lechon', categoriaDestino: 'destetado', claveDeCaptura: null },
      },
    );
    return { loteDeOrigenId: origenId, loteDeDestinoId: destinoId, parId };
  }

  private exigirLoteDeLaCerda(lote: Lote, madre: Animal): void {
    const { especie, localidadId } = lote.instantanea();
    if (especie !== madre.instantanea().especie) throw new CamadaInvalida('El lote debe ser de cerdos.');
    if (localidadId !== madre.instantanea().localidadId)
      throw new CamadaInvalida('La cerda está en otra finca: pase los lechones a destetados desde el lote.');
  }

  /** El lote de la camada ya se revisó al nacer; otro lote de origen debe ser del mismo dueño que la cerda. */
  private async exigirDuenoDeLaCerda(lote: Lote, madre: Animal): Promise<void> {
    const deLaCerda = await this.dependencias.hato.historiales.propiedadVigente(madre.id.valor);
    const { propiedad, propietarioId, propietario, porcentajePropio } = lote.instantanea();
    if (deLaCerda && !mismoDueno(deLaCerda, { propiedad, propietarioId, propietario, porcentajePropio }))
      throw new CamadaInvalida('El lote de donde salen debe tener el mismo dueño y porcentaje que la cerda.');
  }

  private async reintento(operador: Operador, solicitud: SolicitudDeDesteteDeCamada): Promise<string | null> {
    const guardado = await this.dependencias.destetes.buscarPorClave(solicitud.claveDeCaptura);
    if (!guardado) return null;
    const { destete, registradoPor } = guardado;
    return idDelReintento(
      { id: destete.id.valor, registradoPor, coincide: destete.coincideCon(solicitud) },
      operador.usuarioId,
    );
  }

  private async resultado(
    desteteId: string,
    { parto, repetido }: { parto: Parto; repetido: boolean },
  ): Promise<DesteteDeCamadaRegistradoDto> {
    const destete = await this.dependencias.destetes.obtener(desteteId);
    return { destete, nacidosVivos: parto.instantanea().criasVivas, repetido };
  }
}
