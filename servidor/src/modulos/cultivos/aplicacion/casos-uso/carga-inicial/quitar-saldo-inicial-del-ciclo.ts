import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CicloSinSaldoInicial } from '../../../dominio/errores-de-saldo-inicial.js';
import { motivoDeCorreccion } from '../../../dominio/saldo-inicial-del-ciclo.js';
import type { SaldoInicialCargadoDto, SolicitudDeMotivo } from '../../dto/saldo-inicial.dto.js';
import { cicloExistente } from '../ciclos/dependencias-de-ciclos.js';
import type { DependenciasDeSaldoInicial } from './cargar-saldo-inicial-del-ciclo.js';
import {
  exigirQuienCargaSaldoInicial,
  fechaDeInicioParaCorregir,
  FilasDelSaldoInicial,
  saldoVigenteDe,
} from './filas-del-saldo-inicial.js';
import { exigirCicloSinImpedimento, exigirSaldoQueCubraLasMarcas } from './impedimento-del-saldo-inicial.js';

type Entrada = { cicloId: string; solicitud: SolicitudDeMotivo };

export class QuitarSaldoInicialDelCiclo {
  private readonly filas: FilasDelSaldoInicial;

  constructor(private readonly dependencias: DependenciasDeSaldoInicial) {
    this.filas = new FilasDelSaldoInicial(dependencias.auxiliar);
  }

  /**
   * Quita todo el saldo inicial de un ciclo con la carga abierta (respuesta del representante del 2026-12-21): pone filas
   * contrarias de todo el saldo y deja el ciclo sin fecha de corte («planificado» si no tiene siembra real ni otros
   * registros). Así el costo se carga en el ciclo correcto o el ciclo se anula. Deja `anular` en la auditoría con el
   * saldo quitado y exige motivo. Con la carga cerrada se rechaza: el ajuste se hace en Contabilidad.
   * @throws SinPermisoDeCostos, SinPermisoParaCargarSaldoInicial si falta alguno de los dos permisos.
   * @throws SaldoInicialInvalido si falta el motivo.
   * @throws SaldoInicialSinFechaDeInicio, CorreccionConCargaCerrada según la carga de la empresa.
   * @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve.
   * @throws CicloNoAbierto, CicloSinSaldoInicial, SaldoInicialConCostoSalido.
   */
  async ejecutar(operador: Operador, entrada: Entrada): Promise<SaldoInicialCargadoDto> {
    await exigirQuienCargaSaldoInicial(this.dependencias.permisos, operador);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.quitar(operador, entrada));
  }

  private async quitar(operador: Operador, entrada: Entrada): Promise<SaldoInicialCargadoDto> {
    const { ciclos, auditoria, cargaInicial, referencias } = this.dependencias;
    const { cicloId } = entrada;
    const motivo = motivoDeCorreccion(entrada.solicitud.motivo);
    await fechaDeInicioParaCorregir(cargaInicial, operador);
    const ciclo = await cicloExistente(ciclos, cicloId);
    const { filas, vigentes } = await this.filas.delCiclo(cicloId);
    await exigirCicloSinImpedimento(referencias, { ciclo, filas });
    if (vigentes.length === 0) throw new CicloSinSaldoInicial();
    const anteriorCentavos = vigentes.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
    await exigirSaldoQueCubraLasMarcas(referencias, { cicloId, anteriorCentavos, nuevoCentavos: 0 });
    ciclo.quitarSaldoInicial({ conRegistrosPropios: await referencias.conRegistrosPropios(cicloId) });
    await ciclos.guardar(ciclo);
    await this.filas.contrariar(ciclo, vigentes);
    const quitado = saldoVigenteDe(cicloId, vigentes);
    await auditoria.registrar({
      recurso: 'cultivos.ciclos',
      registroId: cicloId,
      accion: 'anular',
      anterior: quitado,
      motivo,
    });
    return quitado;
  }
}
