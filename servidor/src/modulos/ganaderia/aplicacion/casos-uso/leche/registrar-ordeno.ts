import { RecursoDuplicado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Ordeno } from '../../../dominio/ordeno.js';
import type { OrdenoRegistradoDto, SolicitudDeOrdeno } from '../../dto/leche.dto.js';
import { idDelReintento } from '../reproduccion/preparar-evento-de-hembra.js';
import type { DependenciasDeOrdenos } from './dependencias-de-leche.js';
import { publicarLecheRegistrada } from './eventos-de-leche.js';
import { PreparadorDeOrdeno } from './preparador-de-ordeno.js';

export class RegistrarOrdeno {
  private readonly preparador: PreparadorDeOrdeno;

  constructor(private readonly dependencias: DependenciasDeOrdenos) {
    this.preparador = new PreparadorDeOrdeno(dependencias);
  }

  /**
   * Registra el ordeño de una finca, con sus destinos y sus entregas por comprador. Devuelve los avisos que no lo
   * bloquean: la leche de consumo interno en régimen general (Ley del IVA art. 3 num. 6 y 9) y las hembras de la finca
   * que siguen en retiro de leche. Con la misma clave de captura, repetir devuelve el ordeño ya creado (`repetido`).
   * @throws RecursoNoEncontrado si la finca o un comprador no existen o el operador no los ve.
   * @throws PeriodoCerradoEnGanaderia si la fecha del ordeño cae dentro del cierre de Ganadería.
   * @throws LecheInvalida, DestinosDeLecheNoCuadran, EntregasNoCuadran, EspecieNoOrdena, EspecieNoHabilitada o
   *   FechaFutura si no cumple las reglas.
   * @throws RecursoDuplicado si la finca ya tiene un ordeño de esa especie ese día y turno.
   * @throws ClaveDeCapturaReutilizada si la clave ya creó otro ordeño o lo creó otra persona.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeOrdeno): Promise<OrdenoRegistradoDto> {
    const { unidadDeTrabajo, localidades, repositorio, cierre } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await localidades.exigir(solicitud.localidadId);
      const { localidadId, claveDeCaptura, ...cambios } = solicitud;
      const datos = await this.preparador.datos(operador, cambios);
      const ordeno = Ordeno.registrar(Identificador.desde(operador.empresaId), localidadId, {
        ...datos,
        claveDeCaptura,
      });
      const previo = await this.reintento(operador, ordeno);
      if (previo) return this.respuesta(operador, previo, true);
      await cierre.exigirAbierto(datos.fecha);
      if (!(await repositorio.agregar(ordeno))) return this.alChocar(operador, ordeno);
      const guardado = await this.dependencias.consultas.obtenerOrdeno(ordeno.id.valor);
      await publicarLecheRegistrada(this.dependencias, operador, guardado);
      return { ordeno: guardado, avisos: await this.preparador.avisos(operador, guardado), repetido: false };
    });
  }

  /** El ordeño que ya creó esa clave, si el contenido y quien lo registró son los mismos. */
  private async reintento(operador: Operador, pedido: Ordeno): Promise<string | null> {
    const clave = pedido.instantanea().claveDeCaptura;
    if (clave === null) return null;
    const guardado = await this.dependencias.repositorio.buscarPorClave(clave);
    if (!guardado) return null;
    const { ordeno, registradoPor } = guardado;
    const coincide = ordeno.coincideCon(pedido);
    return idDelReintento({ id: ordeno.id.valor, registradoPor, coincide }, operador.usuarioId);
  }

  /** No se guardó: o la misma clave la ganó otra solicitud a la vez, o la finca ya tiene ese ordeño. */
  private async alChocar(operador: Operador, pedido: Ordeno): Promise<OrdenoRegistradoDto> {
    const previo = await this.reintento(operador, pedido);
    if (!previo)
      throw new RecursoDuplicado(
        'Esa finca ya tiene un ordeño de esa especie en ese día y turno: corríjalo en vez de repetirlo.',
      );
    return this.respuesta(operador, previo, true);
  }

  private async respuesta(operador: Operador, id: string, repetido: boolean): Promise<OrdenoRegistradoDto> {
    const ordeno = await this.dependencias.consultas.obtenerOrdeno(id);
    return { ordeno, avisos: await this.preparador.avisos(operador, ordeno), repetido };
  }
}
