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
import { SegundaPersona, type AutorizacionPrevia, type Autorizante } from '../../funciones/segunda-persona.js';
import type { AutorizacionesDeFunciones } from '../../puertos/puertos-de-autorizacion.js';
import type { CandadoDeFunciones, FuncionesDeLaEmpresa } from '../../puertos/puertos-de-funciones.js';
import type { InventariosPeriodicosDeLaEmpresa } from '../../puertos/puertos-para-apagar.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  funciones: FuncionesDeLaEmpresa;
  candado: CandadoDeFunciones;
  revisor: RevisorAlApagar;
  segundaPersona: SegundaPersona;
  autorizaciones: AutorizacionesDeFunciones;
  inventarios: InventariosPeriodicosDeLaEmpresa;
  auditoria: Auditoria;
  reloj: Reloj;
}

/** Sin nadie que autorice (todavía): la que se usa cuando el cambio no apaga caja ni existencias. */
const SIN_AUTORIZACION: AutorizacionPrevia = { hayOtras: false, autorizadaPor: null };

/** Lo que `correr` arma paso a paso y la auditoría guarda. */
interface Constancias {
  autorizacionId: string | null;
  conteoCentavos: number | null;
}

/**
 * Enciende o apaga caja, crédito, cartera y control de existencias de la empresa (`funciones.configurar`, §24.3 y
 * §24.8-K). Toma el candado exclusivo de la empresa con espera acotada (`funciones_ocupadas`), relee la fila,
 * valida (el crédito exige la cartera; no se apaga lo que tiene datos pendientes), exige segunda persona para apagar
 * caja o existencias, deja el conteo valuado si queda mercadería como inventario periódico, guarda y audita
 * `configurar` con el antes y el después, todo en la misma transacción. La credencial de la segunda persona se
 * verifica antes de abrirla: es lenta y no debe sostener el candado.
 */
export class CambiarFunciones extends CasoDeUsoConFuncion<
  SolicitudDeCambioDeFunciones,
  FuncionesDto,
  AutorizacionPrevia
> {
  readonly requisito = exento('Es quien cambia las funciones: toma el candado exclusivo en lugar del compartido');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected override async antesDeAbrir(operador: Operador, solicitud: SolicitudDeCambioDeFunciones) {
    if (solicitud.caja && solicitud.controlDeExistencias) return SIN_AUTORIZACION;
    return this.dependencias.segundaPersona.preparar(operador, solicitud.segundaPersona);
  }

  protected async correr(
    operador: Operador,
    solicitud: SolicitudDeCambioDeFunciones,
    previa: AutorizacionPrevia,
  ): Promise<FuncionesDto> {
    const { candado, funciones, revisor } = this.dependencias;
    await candado.tomarExclusivo();
    const antes = await funciones.leer();
    if (!antes) throw new FuncionesSinConfigurar();
    const despues = soloLasFunciones(solicitud);
    const cambios = cambiosEntre(antes, despues);
    if (!hayCambios(cambios)) return antes;
    exigirCoherencia(despues);
    const revision = await revisor.revisar(cambios, operador);
    const autorizante = this.autorizante(operador, cambios, previa);
    const constancias = await this.dejarConstancias({ operador, solicitud, cambios, autorizante }, revision.pideConteo);
    await funciones.guardar(despues);
    await this.auditar({ operador, solicitud, antes, cambios, constancias });
    return despues;
  }

  private autorizante(operador: Operador, cambios: CambiosDeFunciones, previa: AutorizacionPrevia): Autorizante | null {
    return exigeSegundaPersona(cambios) ? SegundaPersona.resolver(operador.usuarioId, previa) : null;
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
    await this.dependencias.inventarios.registrarCambioDeControl({
      fecha: await this.dependencias.reloj.hoy(operador),
      valorCentavos,
      contadoPor: operador.usuarioId,
      autorizadoPor: autorizante?.autorizadaPor ?? operador.usuarioId,
      motivo: solicitud.motivo,
    });
    return valorCentavos;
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
