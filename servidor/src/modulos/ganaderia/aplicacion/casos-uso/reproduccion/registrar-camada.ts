import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Animal } from '../../../dominio/animal.js';
import { exigirDatosDeCamada, exigirEspecieConCamada, exigirLoteDeLaCamada } from '../../../dominio/camada.js';
import type { Lote } from '../../../dominio/lote.js';
import { MovimientoDeLote } from '../../../dominio/movimiento-de-lote.js';
import { Parto } from '../../../dominio/parto.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import type { CamadaRegistradaDto, SolicitudDeCamada } from '../../dto/reproduccion.dto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { exigirFechaDelLote, lotesBloqueados } from '../movimientos-de-lote/libro-del-lote.js';
import type { DependenciasDeCamada } from './dependencias-de-reproduccion.js';
import { camadaDadaDeAlta, datosDelEventoDeCamada } from './eventos-de-camada.js';
import { idDelReintento, prepararEventoDeHembra } from './preparar-evento-de-hembra.js';
import {
  categoriaPropuestaDeLaMadre,
  revisarContraLosPartosPrevios,
  servicioDelParto,
} from './reglas-compartidas-del-parto.js';

interface Camada {
  madre: Animal;
  lote: Lote | null;
  solicitud: SolicitudDeCamada;
}

export class RegistrarCamada {
  constructor(private readonly dependencias: DependenciasDeCamada) {}

  /**
   * Registra el parto de una cerda con su camada: los nacidos vivos entran juntos, como `lechon`, al lote elegido; los
   * muertos y las momias quedan solo en el parto. Todo en la misma transacción. Con `claveDeCaptura`, repetir la misma
   * solicitud devuelve lo ya guardado.
   * @throws RecursoNoEncontrado si la cerda, el lote o el servicio no existen o el operador no los ve.
   * @throws CamadaInvalida si no es una cerda o el lote no le sirve (especie, finca, dueño, peso).
   * @throws PartoInvalido, CriasPorPartoFueraDeRango, ServicioNoCorresponde, FechaFutura, EventoFueraDeLaVida,
   *   EventoSoloParaHembras, AnimalDadoDeBaja, LoteCerrado, LoteDeOtroManejo, MovimientoInvalido,
   *   AnteriorAUnTraslado, PeriodoCerradoEnGanaderia, PartoYaRegistrado o ClaveDeCapturaReutilizada.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeCamada): Promise<CamadaRegistradaDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.registrar(operador, solicitud));
  }

  private async registrar(operador: Operador, solicitud: SolicitudDeCamada): Promise<CamadaRegistradaDto> {
    const madre = await animalExistente(this.dependencias.animales, solicitud.madreId);
    exigirEspecieConCamada(madre.instantanea().especie);
    exigirDatosDeCamada(solicitud);
    // El lote se bloquea antes de buscar el reintento: dos solicitudes a la vez esperan turno.
    const lote = solicitud.loteId === null ? null : await this.lote(solicitud.loteId);
    const previo = await this.reintento(operador, solicitud);
    if (previo) return this.repetir(operador, { madre, partoId: previo });
    return this.anotar(operador, { madre, lote, solicitud });
  }

  private async lote(loteId: string): Promise<Lote> {
    const [lote] = await lotesBloqueados(this.dependencias, [loteId]);
    return lote!;
  }

  private async anotar(operador: Operador, camada: Camada): Promise<CamadaRegistradaDto> {
    const { partos, consultasDePartos, hato } = this.dependencias;
    const { madre, solicitud } = camada;
    const { madreId, fecha } = solicitud;
    await hato.cierre.exigirAbierto(fecha);
    const evento = { hembraId: madreId, fecha, jornadaId: null, nombre: 'El parto' };
    await prepararEventoDeHembra(this.dependencias, operador, evento);
    await servicioDelParto(this.dependencias, solicitud);
    const avisos = await revisarContraLosPartosPrevios(this.dependencias, operador, { madre, ...solicitud });
    await this.exigirLote(operador, camada);
    const parto = this.parto(operador, camada);
    if (!(await partos.agregar(parto))) throw new ClaveDeCapturaReutilizada();
    await this.ingresarLechones(operador, camada, parto.id.valor);
    const delParto = { madre, tipo: solicitud.tipo };
    const propuesta = await categoriaPropuestaDeLaMadre(this.dependencias, operador, delParto);
    const dto = await consultasDePartos.obtener(parto.id.valor);
    return { parto: dto, categoriaPropuestaDeLaMadre: propuesta, avisos, repetido: false };
  }

  private parto(operador: Operador, { madre, solicitud }: Camada): Parto {
    const { loteId, pesoTotalKg, ...datos } = solicitud;
    const { especie } = madre.instantanea();
    const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
    return Parto.registrar(empresaId, { ...datos, loteDeCriasId: loteId, especie });
  }

  private async exigirLote(operador: Operador, { madre, lote, solicitud }: Camada): Promise<void> {
    if (!lote) return;
    const deLaCerda = await this.dependencias.hato.historiales.propiedadVigente(solicitud.madreId);
    const { especie, localidadId } = madre.instantanea();
    const datos = lote.instantanea();
    exigirLoteDeLaCamada({ especie, localidadId, ...deLaCerda! }, { ...datos, propiedad: datos.propiedad! });
    const { cierre } = this.dependencias.hato;
    await exigirFechaDelLote(operador, { ...this.dependencias, cierre }, { lote, fecha: solicitud.fecha });
  }

  private async ingresarLechones(operador: Operador, { madre, lote, solicitud }: Camada, partoId: string) {
    if (!lote) return;
    const movimiento = MovimientoDeLote.registrar(Identificador.desde(operador.empresaId), {
      loteId: lote.id.valor,
      localidadId: lote.instantanea().localidadId,
      fecha: solicitud.fecha,
      tipo: 'nacimiento',
      categoria: 'lechon',
      cabezas: solicitud.criasVivas,
      pesoTotalKg: solicitud.pesoTotalKg,
      detalle: null,
      partoId,
    });
    await this.dependencias.movimientos.agregar([movimiento]);
    const datos = datosDelEventoDeCamada(operador, { nacimiento: movimiento.instantanea(), madre });
    await this.dependencias.hato.publicadorDeEventos.publicar([camadaDadaDeAlta(datos)]);
  }

  private async reintento(operador: Operador, solicitud: SolicitudDeCamada): Promise<string | null> {
    if (solicitud.claveDeCaptura === null) return null;
    const guardado = await this.dependencias.partos.buscarPorClave(solicitud.claveDeCaptura);
    if (!guardado) return null;
    const { parto, registradoPor } = guardado;
    const coincide =
      parto.coincideCon({ ...solicitud, loteDeCriasId: solicitud.loteId }) &&
      (await this.coincideElPeso(parto.id.valor, solicitud.pesoTotalKg));
    return idDelReintento({ id: parto.id.valor, registradoPor, coincide }, operador.usuarioId);
  }

  private async coincideElPeso(partoId: string, pesoTotalKg: string | null): Promise<boolean> {
    const nacimiento = (await this.dependencias.movimientos.delParto(partoId)).find(
      (m) => m.instantanea().tipo === 'nacimiento',
    );
    if (!nacimiento) return true;
    return Number(nacimiento.instantanea().pesoTotalKg ?? 0) === Number(pesoTotalKg ?? 0);
  }

  /** Devuelve lo que ya dejó la camada sin crear nada. */
  private async repetir(
    operador: Operador,
    { madre, partoId }: { madre: Animal; partoId: string },
  ): Promise<CamadaRegistradaDto> {
    const parto = await this.dependencias.consultasDePartos.obtener(partoId);
    const delParto = { madre, tipo: parto.tipo };
    const propuesta = await categoriaPropuestaDeLaMadre(this.dependencias, operador, delParto);
    return { parto, categoriaPropuestaDeLaMadre: propuesta, avisos: [], repetido: true };
  }
}
