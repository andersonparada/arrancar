import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenoConAvisosDto, SolicitudDeCorreccionDeOrdeno } from '../../dto/leche.dto.js';
import { ordenoExistente, type DependenciasDeOrdenos } from './dependencias-de-leche.js';
import { publicarLecheCorregida } from './eventos-de-leche.js';
import { PreparadorDeOrdeno } from './preparador-de-ordeno.js';

interface Correccion {
  ordenoId: string;
  solicitud: SolicitudDeCorreccionDeOrdeno;
}

export class CorregirOrdeno {
  private readonly preparador: PreparadorDeOrdeno;

  constructor(private readonly dependencias: DependenciasDeOrdenos) {
    this.preparador = new PreparadorDeOrdeno(dependencias);
  }

  /**
   * Corrige cualquier dato del ordeño menos su finca (si se equivocó de finca, se elimina y se registra de nuevo);
   * las entregas se reemplazan. Queda en la auditoría (`corregir`) cómo estaba, con sus entregas.
   * @throws RecursoNoEncontrado si no existe o no se ve (o un comprador no existe).
   * @throws PeriodoCerradoEnGanaderia si la fecha del ordeño, la de antes o la nueva, cae dentro del cierre.
   * @throws LecheInvalida, DestinosDeLecheNoCuadran, EntregasNoCuadran, EspecieNoOrdena, EspecieNoHabilitada,
   *   FechaFutura o CambioSinEfecto si no cumple las reglas.
   * @throws RecursoDuplicado si la finca ya tiene otro ordeño de esa especie ese día y turno.
   */
  ejecutar(operador: Operador, { ordenoId, solicitud }: Correccion): Promise<OrdenoConAvisosDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, cierre } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ordeno = await ordenoExistente(repositorio, ordenoId);
      const anterior = await consultas.obtenerOrdeno(ordenoId);
      await cierre.exigirAbierto(anterior.fecha, solicitud.fecha);
      ordeno.corregir(await this.preparador.datos(operador, solicitud));
      await repositorio.guardar(ordeno);
      await auditoria.registrar({ recurso: 'ganaderia.leche', registroId: ordenoId, accion: 'corregir', anterior });
      const nuevo = await consultas.obtenerOrdeno(ordenoId);
      await publicarLecheCorregida(this.dependencias, operador, { anterior, nuevo });
      return { ordeno: nuevo, avisos: await this.preparador.avisos(operador, nuevo) };
    });
  }
}
