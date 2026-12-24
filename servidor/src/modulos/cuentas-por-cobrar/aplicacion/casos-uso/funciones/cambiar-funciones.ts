import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { ExistenciasSinConteo, FuncionesSinConfigurar } from '../../../dominio/errores-de-funciones.js';
import {
  cambiosEntre,
  exigeSegundaPersona,
  exigirCoherencia,
  hayCambios,
  type CambiosDeFunciones,
  type FuncionesDeEmpresa,
} from '../../../dominio/funciones-de-empresa.js';
import type { FuncionesDto, SolicitudDeCambioDeFunciones } from '../../dto/funciones.dto.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import { huellaDeApagar } from '../../funciones/huella-de-la-operacion.js';
import type { RevisorAlApagar } from '../../funciones/revisor-al-apagar.js';
import type { RevisorAlEncender } from '../../funciones/revisor-al-encender.js';
import type { PreparadorDeAutorizacion } from '../../funciones/preparador-de-autorizacion.js';
import type { AutorizacionPrevia, Autorizante } from '../../funciones/segunda-persona.js';
import type { AutorizacionesDeFunciones } from '../../puertos/puertos-de-autorizacion.js';
import type { CandadoDeFunciones, FuncionesDeLaEmpresa } from '../../puertos/puertos-de-funciones.js';
import type { ConteoReemplazado, InventariosPeriodicosDeLaEmpresa } from '../../puertos/puertos-para-apagar.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  funciones: FuncionesDeLaEmpresa;
  candado: CandadoDeFunciones;
  revisor: RevisorAlApagar;
  encendido: RevisorAlEncender;
  autorizacion: PreparadorDeAutorizacion;
  autorizaciones: AutorizacionesDeFunciones;
  inventarios: InventariosPeriodicosDeLaEmpresa;
  auditoria: Auditoria;
  reloj: Reloj;
}

const LECTURA_PREVIA = exento('Lectura previa sin candado: solo decide si hace falta verificar la credencial');

/** Lo que `correr` arma paso a paso y la auditoría guarda. */
interface Constancias {
  autorizacionId: string | null;
  conteoCentavos: number | null;
}

/**
 * Enciende o apaga caja, crédito, cartera y control de existencias de la empresa (`funciones.configurar`, §24.3 y
 * §24.8-K). Toma el candado exclusivo de la empresa con espera acotada (`funciones_ocupadas`), relee la fila,
 * valida (el crédito exige la cartera; la caja exige Bancos; no se apaga lo que tiene datos pendientes), exige segunda persona para apagar
 * caja o existencias, deja el conteo valuado si queda mercadería como inventario periódico, guarda y audita
 * `configurar` con el antes y el después, todo en la misma transacción. La credencial de la segunda persona se
 * verifica antes de abrirla: es lenta y no debe sostener el candado.
 */
export class CambiarFunciones extends CasoDeUsoConFuncion<
  SolicitudDeCambioDeFunciones,
  FuncionesDto,
  AutorizacionPrevia | null
> {
  readonly requisito = exento('Es quien cambia las funciones: toma el candado exclusivo en lugar del compartido');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /**
   * Verifica la credencial solo si el cambio de verdad apaga caja o existencias, según una lectura previa sin candado
   * (así quien no cambia nada no puede adivinar contraseñas). Dentro de la transacción se vuelve a comprobar con la
   * fila bloqueada: si ya no hace falta, la credencial se ignora; si ahora sí hace falta y no se preparó, se pide.
   */
  protected override async antesDeAbrir(operador: Operador, solicitud: SolicitudDeCambioDeFunciones) {
    const { guardia, funciones, autorizacion } = this.dependencias;
    const antes = await guardia.ejecutar(operador, LECTURA_PREVIA, () => funciones.leer());
    if (!antes) return null;
    const despues = soloLasFunciones(solicitud);
    const cambios = cambiosEntre(antes, despues);
    if (!hayCambios(cambios)) return null;
    exigirCoherencia(despues);
    if (!exigeSegundaPersona(cambios)) return null;
    const operacion = { accion: 'apagar_funcion', apaga: cambios.apaga };
    return autorizacion.preparar(operador, operacion, solicitud.segundaPersona);
  }

  protected async correr(
    operador: Operador,
    solicitud: SolicitudDeCambioDeFunciones,
    previa: AutorizacionPrevia | null,
  ): Promise<FuncionesDto> {
    const { candado, funciones, revisor } = this.dependencias;
    await candado.tomarExclusivo();
    const antes = await funciones.leer();
    if (!antes) throw new FuncionesSinConfigurar();
    const despues = soloLasFunciones(solicitud);
    const cambios = cambiosEntre(antes, despues);
    if (!hayCambios(cambios)) return antes;
    exigirCoherencia(despues);
    await this.dependencias.encendido.revisar(cambios, operador);
    const revision = await revisor.revisar(cambios, operador);
    const autorizante = await this.autorizante(operador, cambios, previa);
    const constancias = await this.dejarConstancias({ operador, solicitud, cambios, autorizante }, revision.pideConteo);
    await funciones.guardar(despues);
    await this.auditar({ operador, solicitud, antes, cambios, constancias });
    return revision.avisos.length > 0 ? { ...despues, avisos: revision.avisos } : despues;
  }

  private async autorizante(
    operador: Operador,
    cambios: CambiosDeFunciones,
    previa: AutorizacionPrevia | null,
  ): Promise<Autorizante | null> {
    return exigeSegundaPersona(cambios) ? this.dependencias.autorizacion.resolver(operador, previa) : null;
  }

  private async dejarConstancias(contexto: ContextoDeConstancias, pideConteo: boolean): Promise<Constancias> {
    const autorizacionId = await this.registrarAutorizacion(contexto);
    const conteoCentavos = pideConteo ? await this.registrarConteo(contexto) : null;
    return { autorizacionId, conteoCentavos };
  }

  private async registrarAutorizacion({
    operador,
    cambios,
    autorizante,
  }: ContextoDeConstancias): Promise<string | null> {
    if (!autorizante) return null;
    const { autorizaciones, auditoria } = this.dependencias;
    const id = await autorizaciones.registrar({
      huellaDeLaOperacion: huellaDeApagar(operador.empresaId, cambios.apaga),
      solicitadaPor: operador.usuarioId,
      ...autorizante,
    });
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.autorizaciones',
      registroId: id,
      accion: 'autorizar',
      anterior: { accion: 'apagar_funcion', apaga: cambios.apaga, solicitadaPor: operador.usuarioId, ...autorizante },
    });
    return id;
  }

  private async registrarConteo({ operador, solicitud, autorizante }: ContextoDeConstancias): Promise<number> {
    if (!solicitud.conteo) throw new ExistenciasSinConteo();
    const valorCentavos = aCentavos(solicitud.conteo.valor);
    const reemplazado = await this.dependencias.inventarios.registrarCambioDeControl({
      fecha: await this.dependencias.reloj.hoy(operador),
      valorCentavos,
      contadoPor: operador.usuarioId,
      autorizadoPor: autorizante?.autorizadaPor ?? operador.usuarioId,
      motivo: solicitud.motivo,
    });
    if (reemplazado) await this.auditarConteoReemplazado(reemplazado, solicitud.motivo);
    return valorCentavos;
  }

  private async auditarConteoReemplazado({ id, ...anterior }: ConteoReemplazado, motivo: string): Promise<void> {
    await this.dependencias.auditoria.registrar({
      recurso: 'cuentas-por-cobrar.inventarios-periodicos',
      registroId: id,
      accion: 'anular',
      motivo,
      anterior: { id, ...anterior },
    });
  }

  private async auditar(datos: DatosDeAuditoria): Promise<void> {
    const { operador, solicitud, antes, cambios, constancias } = datos;
    await this.dependencias.auditoria.registrar({
      recurso: 'cuentas-por-cobrar.funciones',
      registroId: operador.empresaId,
      accion: 'configurar',
      motivo: solicitud.motivo,
      anterior: { antes, despues: soloLasFunciones(solicitud), ...cambios, ...constancias },
    });
  }
}

interface ContextoDeConstancias {
  operador: Operador;
  solicitud: SolicitudDeCambioDeFunciones;
  cambios: CambiosDeFunciones;
  autorizante: Autorizante | null;
}

interface DatosDeAuditoria {
  operador: Operador;
  solicitud: SolicitudDeCambioDeFunciones;
  antes: FuncionesDeEmpresa;
  cambios: CambiosDeFunciones;
  constancias: Constancias;
}

function soloLasFunciones({ caja, credito, cartera, controlDeExistencias }: FuncionesDto): FuncionesDto {
  return { caja, credito, cartera, controlDeExistencias };
}
