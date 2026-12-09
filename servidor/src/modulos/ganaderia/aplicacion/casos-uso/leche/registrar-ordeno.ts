import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Ordeno } from '../../../dominio/ordeno.js';
import type { OrdenoConAvisosDto, SolicitudDeOrdeno } from '../../dto/leche.dto.js';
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
   * que siguen en retiro de leche.
   * @throws RecursoNoEncontrado si la finca o un comprador no existen o el operador no los ve.
   * @throws LecheInvalida, DestinosDeLecheNoCuadran, EntregasNoCuadran, EspecieNoOrdena, EspecieNoHabilitada o
   *   FechaFutura si no cumple las reglas.
   * @throws RecursoDuplicado si la finca ya tiene un ordeño de esa especie ese día y turno.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeOrdeno): Promise<OrdenoConAvisosDto> {
    const { unidadDeTrabajo, localidades, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await localidades.exigir(solicitud.localidadId);
      const { localidadId, ...cambios } = solicitud;
      const datos = await this.preparador.datos(operador, cambios);
      const ordeno = Ordeno.registrar(Identificador.desde(operador.empresaId), localidadId, datos);
      await repositorio.agregar(ordeno);
      const guardado = await consultas.obtenerOrdeno(ordeno.id.valor);
      await publicarLecheRegistrada(this.dependencias, operador, guardado);
      return { ordeno: guardado, avisos: await this.preparador.avisos(operador, guardado) };
    });
  }
}
