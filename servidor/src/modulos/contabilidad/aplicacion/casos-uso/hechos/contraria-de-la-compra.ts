import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeDocumentoRegistrado } from '../../../../core/contratos/libro-de-compras.contratos.js';
import { partidaContraria } from '../../../dominio/hechos/partida-contraria.js';
import type { LineaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import { candidatasDeLaCompra } from '../../../dominio/hechos/reglas/libro-de-compras-recogida.js';
import type { Partida } from '../../../dominio/partida.js';
import type { Anulando } from './anulacion-de-lo-recogido.js';
import type { AnulacionDeLoRecogidoPorRevisar } from '../../../dominio/hechos/errores-de-hechos.js';
import { CanceladorDePartidas } from './cancelador-de-partidas.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { GeneradorDePartida } from './generador-de-partida.js';
import { LineasEnLaPuente } from './lineas-en-la-puente.js';
import type { Recogido } from './lo-recogido-por-la-apertura.js';

interface PorAnular extends Anulando {
  recogido: Recogido;
  /** El día de la anulación, nunca antes del inicio contable. */
  fecha: string;
  porRevisar: () => AnulacionDeLoRecogidoPorRevisar;
}

const laMayor = (fechas: readonly string[]): string => fechas.reduce((mayor, una) => (una > mayor ? una : mayor));

/**
 * La partida que quita de la contabilidad una compra o nota que recogió la apertura (CT-ORI-h): reversa las partidas
 * de clasificación que tuviera (descartes, devoluciones, marcas) y asienta la contraria, con la fecha de la anulación.
 */
export class ContrariaDeLaCompra {
  private readonly cancelador: CanceladorDePartidas;
  private readonly generador: GeneradorDePartida;
  private readonly puentes: LineasEnLaPuente;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.cancelador = new CanceladorDePartidas(dependencias);
    this.generador = new GeneradorDePartida(dependencias);
    this.puentes = new LineasEnLaPuente(dependencias);
  }

  /**
   * @throws AnulacionDeLoRecogidoPorRevisar si ninguna línea va a una cuenta que la apertura haya traído.
   * @throws FaltaEnlace y los demás errores de una partida: quien llama deshace también las reversas.
   */
  async asentar(operador: Operador, anulando: PorAnular): Promise<void> {
    const vigentes = await this.dependencias.origenes.vigentesDe(anulando.cancelacion.origen);
    const accesorias = vigentes.filter((partida) => !partida.instantanea().deLoRecogido);
    await this.reversar(operador, { anulando, partidas: accesorias });
    // Una anulación que llega en dos eventos deja una sola contraria.
    if (accesorias.length < vigentes.length) return;
    const lineas = await this.lineas(anulando);
    const fecha = laMayor([anulando.fecha, ...accesorias.map((partida) => partida.fecha)]);
    const plan = {
      fechaDelHecho: fecha,
      glosa: `Anulación de ${anulando.recogido.partidas[0]!.glosa}, ya incluida en la apertura`.slice(0, 500),
      origen: anulando.cancelacion.origen,
      lineas,
      deLoRecogido: true,
    };
    await this.generador.generar(operador, { eventoId: anulando.evento.id, planes: [plan] });
  }

  private async reversar(
    operador: Operador,
    { anulando, partidas }: { anulando: PorAnular; partidas: readonly Partida[] },
  ): Promise<void> {
    const { evento, cancelacion, fecha } = anulando;
    const { ajustes } = cancelacion.cancelacion;
    await this.cancelador.deshacerDeLoRecogido(operador, {
      partidas,
      plan: { ...cancelacion, fechaDelHecho: fecha, cancelacion: { forma: 'reversar', ajustes } },
      causa: { eventoId: evento.id, nombre: evento.nombre },
    });
  }

  private async lineas(anulando: PorAnular): Promise<LineaPlanificada[]> {
    const { recogido, cancelacion } = anulando;
    const datos = recogido.evento.datos as DatosDeDocumentoRegistrado;
    const puenteDe = await this.puentes.de(datos.lineas, anulando);
    const periodoDeclarado = cancelacion.cancelacion.ajustes?.periodoDeclarado ?? false;
    const candidatas = candidatasDeLaCompra(datos, { periodoDeclarado, puenteDe });
    const inicio = await this.dependencias.inicios.obtener();
    const modulos = inicio?.modulosDeLaApertura ?? new Set<string>();
    const contraria = partidaContraria(candidatas, { modulos, destino: datos.destino });
    if (contraria.tipo === 'por_revisar') throw anulando.porRevisar();
    return contraria.lineas;
  }
}
