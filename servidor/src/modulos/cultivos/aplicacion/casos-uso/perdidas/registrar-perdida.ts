import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { exigirFechaDePerdida, perdidaSinActa } from '../../../dominio/datos-de-perdida.js';
import { PerdidaRegistrada } from '../../../dominio/eventos-de-cosechas.js';
import { Perdida } from '../../../dominio/perdida.js';
import type { AvisoDePerdida, PerdidaDto, SolicitudDePerdida, VistaDePerdidas } from '../../dto/perdida.dto.js';
import { bajaDePerdida, parcelasAfectadasDe, type BajaDePerdida } from './armar-perdida.js';
import { datosDeEventoDePerdida, filaDePerdida } from './datos-de-perdida-para-otros.js';
import { cicloAbiertoParaPerder, type DependenciasDePerdidas } from './dependencias-de-perdidas.js';
import { perdidaParaVer } from './recortar-perdida.js';

/** Clave del correlativo de las pérdidas por empresa y año. */
const CLAVE_DE_CORRELATIVO = 'cultivos.perdidas';

const AVISO_SIN_ACTA: AvisoDePerdida = {
  codigo: 'perdida_sin_acta',
  mensaje:
    'Sin acta notarial (sequía, granizo, plaga u otro caso fortuito) o sin denuncia (robo), la SAT puede tratar la pérdida como faltante gravado con IVA y negar su deducción en el ISR. Levante el acta pronto, con fotos y el informe del agrónomo como anexos.',
};

export class RegistrarPerdida {
  constructor(private readonly dependencias: DependenciasDePerdidas) {}

  /**
   * Da de baja el porcentaje del costo en proceso del ciclo (o el monto escrito, con tope del saldo): la fila contraria
   * va al auxiliar y la pérdida se anuncia para que Contabilidad la lleve a gasto. Sin acta se avisa, no se bloquea.
   * @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve.
   * @throws PerdidaDeCicloCerrado si el ciclo está cerrado o anulado.
   * @throws FechaDePerdidaInvalida, PerdidaInvalida, SoporteOtraSinDetalle, MontoSinPermiso o PerdidaMayorQueElSaldo.
   */
  ejecutar(
    operador: Operador,
    entrada: { solicitud: SolicitudDePerdida; vista: VistaDePerdidas },
  ): Promise<PerdidaDto> {
    const { unidadDeTrabajo, ciclos, reloj, consultas, costos, fechaDeInicio } = this.dependencias;
    const { solicitud, vista } = entrada;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ciclo = await cicloAbiertoParaPerder(ciclos, solicitud.cicloId);
      const hoy = await reloj.hoy(operador);
      exigirFechaDePerdida(solicitud.fecha, { hoy, inicio: await fechaDeInicio.obtener(operador) });
      ciclo.exigirHechoAnteriorAlOcupanteNuevo(solicitud.fecha);
      const { saldoCentavos } = await costos.aLaFecha(ciclo.id.valor, solicitud.fecha);
      const baja = bajaDePerdida({ solicitud, saldoCentavos, vista });
      const perdida = await this.armar(operador, { ciclo, solicitud, baja });
      await this.guardar(operador, { ciclo, perdida });
      const dto = await consultas.obtener(perdida.id.valor);
      return perdidaParaVer({ ...dto, avisos: perdidaSinActa(solicitud.soporte) ? [AVISO_SIN_ACTA] : [] }, vista);
    });
  }

  private async armar(
    operador: Operador,
    entrada: { ciclo: Ciclo; solicitud: SolicitudDePerdida; baja: BajaDePerdida },
  ): Promise<Perdida> {
    const { ciclo, solicitud, baja } = entrada;
    const numero = await this.dependencias.correlativos.siguiente(CLAVE_DE_CORRELATIVO, solicitud.fecha);
    const { cicloId, fecha, causa, detalle, soporte, referenciaDelSoporte } = solicitud;
    return Perdida.registrar(
      { id: Identificador.nuevo<'Perdida'>(), empresaId: Identificador.desde(operador.empresaId), ...numero },
      {
        ...{ cicloId, fecha, causa, detalle, soporte, referenciaDelSoporte, ...baja },
        localidadId: ciclo.instantanea().localidadId,
        parcelas: parcelasAfectadasDe(ciclo, solicitud),
      },
    );
  }

  private async guardar(operador: Operador, { ciclo, perdida }: { ciclo: Ciclo; perdida: Perdida }): Promise<void> {
    const { repositorio, auxiliar, publicadorDeEventos } = this.dependencias;
    const { fecha, montoCentavos } = perdida.instantanea();
    await repositorio.agregar(perdida);
    await auxiliar.agregar(filaDePerdida(perdida, { fecha, montoCentavos: -montoCentavos, esReversa: false }));
    const datos = datosDeEventoDePerdida({ empresaId: operador.empresaId, ciclo, perdida, fecha });
    await publicadorDeEventos.publicar([new PerdidaRegistrada(datos)]);
  }
}
