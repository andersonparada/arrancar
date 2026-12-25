import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CargaInicial } from '../../../dominio/carga-inicial.js';
import type { CargaInicialDto } from '../../dto/datos-de-empresa.dto.js';
import type { DependenciasDeDatosDeEmpresa } from './dependencias.js';

interface CambioDeFechaDeInicio {
  empresaId: string;
  fechaDeInicio: string;
}

export class EstablecerFechaDeInicio {
  constructor(private readonly dependencias: DependenciasDeDatosDeEmpresa) {}

  /**
   * Registra la fecha de inicio la primera vez y la corrige después, mientras la carga esté abierta. Los módulos con
   * movimientos o cierres previos la revisan también la primera vez. Cambiarla queda en la auditoría con la de antes.
   * @throws CargaInicialCerrada si la carga ya se cerró.
   * @throws FechaDeInicioInvalida si no es una fecha real.
   * @throws RecursoNoEncontrado si la empresa no es de la cuenta o el operador no tiene acceso a ella.
   */
  ejecutar(operador: Operador, { empresaId, fechaDeInicio }: CambioDeFechaDeInicio): Promise<CargaInicialDto> {
    const { ejecutorEnEmpresa, repositorioCargas, consultas } = this.dependencias;
    return ejecutorEnEmpresa.ejecutar(operador, empresaId, async () => {
      const carga = await repositorioCargas.buscar(Identificador.desde<'Empresa'>(empresaId));
      const cambio = { empresaId, fechaDeInicio };
      if (carga) await this.corregir(operador, carga, cambio);
      else await this.registrar(operador, cambio);
      return consultas.cargaInicial(empresaId);
    });
  }

  private async registrar(operador: Operador, cambio: CambioDeFechaDeInicio): Promise<void> {
    await this.dependencias.avisos.fechaDeInicioPorCambiar({ ...operador, empresaId: cambio.empresaId }, cambio);
    const id = Identificador.desde<'Empresa'>(cambio.empresaId);
    await this.dependencias.repositorioCargas.guardar(CargaInicial.iniciar(id, cambio.fechaDeInicio));
  }

  /** Si la fecha cambia, los módulos con saldos iniciales dicen si la aceptan antes de guardarla. */
  private async corregir(operador: Operador, carga: CargaInicial, cambio: CambioDeFechaDeInicio): Promise<void> {
    const { avisos, repositorioCargas, consultas, auditoria } = this.dependencias;
    const anterior = await consultas.cargaInicial(cambio.empresaId);
    carga.cambiarFechaDeInicio(cambio.fechaDeInicio);
    if (anterior.fechaDeInicio === carga.instantanea().fechaDeInicio) return;
    await avisos.fechaDeInicioPorCambiar({ ...operador, empresaId: cambio.empresaId }, cambio);
    await repositorioCargas.guardar(carga);
    await auditoria.registrar({
      recurso: 'empresas.cargas-iniciales',
      registroId: cambio.empresaId,
      accion: 'corregir',
      anterior: { ...anterior, fechaDeInicioNueva: carga.instantanea().fechaDeInicio },
    });
  }
}
