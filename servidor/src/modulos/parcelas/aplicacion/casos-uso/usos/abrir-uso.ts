import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { UsoDeUnContrato } from '../../../dominio/errores-de-uso.js';
import { exigirSinTraslape, usoAnteriorA, usoPorCerrarAlAbrir, vispera } from '../../../dominio/periodos-de-uso.js';
import { Uso } from '../../../dominio/uso.js';
import type { FichaDeParcelaDto } from '../../dto/parcela.dto.js';
import type { SolicitudDeUso } from '../../dto/uso.dto.js';
import { fichaDeParcela, parcelaExistente, type DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';
import { cerrarElPeriodo, publicarCambioDeUso } from './cambios-de-uso.js';

interface AperturaDeUso {
  parcelaId: string;
  solicitud: SolicitudDeUso;
  /** El contrato otorgado que abre el uso `cedida_a_terceros`. */
  contratoId?: string;
}

export class AbrirUso {
  constructor(private readonly dependencias: DependenciasDeParcelas) {}

  /**
   * Abre el período de uso. Si queda sin fecha final, cierra el vigente la víspera; un período histórico (con fecha
   * final) no cierra nada. Con la parcela bloqueada, dos aperturas a la vez se atienden una tras otra. Devuelve la
   * ficha, cuyos usos traen el aviso del INAB si se sale de un bosque, una plantación forestal o una conservación.
   * @throws RecursoNoEncontrado si la parcela no existe o el operador no la ve.
   * @throws UsoInvalido, UsoOtroSinDetalle o UsoConFechasInvertidas si el período no sirve.
   * @throws UsosTraslapados si choca con otro período de la parcela.
   * @throws UsoDeUnContrato si el vigente por cerrar lo abrió un contrato otorgado.
   * @throws ErrorEsperado de un módulo de rubro si no deja cerrar el uso vigente.
   */
  ejecutar(operador: Operador, { parcelaId, solicitud, contratoId }: AperturaDeUso): Promise<FichaDeParcelaDto> {
    const { unidadDeTrabajo, repositorio, usos, consultasDeUsos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const parcela = await parcelaExistente(repositorio, parcelaId);
      const existentes = await consultasDeUsos.listar(parcelaId);
      const nuevo = Uso.abrir({ empresaId: Identificador.desde(operador.empresaId), parcelaId, contratoId }, solicitud);
      const { desde, hasta, uso } = nuevo.instantanea();
      const aCerrar = usoPorCerrarAlAbrir({ desde, hasta }, existentes);
      if (aCerrar && aCerrar.contratoId !== null) throw new UsoDeUnContrato();
      const quedan = existentes.filter(({ id }) => id !== aCerrar?.id);
      exigirSinTraslape({ id: nuevo.id.valor, desde, hasta }, quedan);
      if (aCerrar)
        await cerrarElPeriodo(this.dependencias, operador, { uso: aCerrar, hasta: vispera(desde), preguntar: true });
      await usos.agregar(nuevo);
      const usoAnterior = usoAnteriorA(desde, existentes)?.uso ?? null;
      await publicarCambioDeUso(this.dependencias, operador, {
        parcela,
        cambio: { usoAnterior, usoNuevo: uso, desde },
      });
      return fichaDeParcela(this.dependencias, operador, parcelaId);
    });
  }
}
