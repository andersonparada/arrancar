import type { UnidadDeTrabajo } from '../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { UnidadDeTrabajoEnMemoria } from '../../../core/compartido/pruebas/dobles-compartidos.js';
import { GuardiaDeFunciones } from '../guardia-de-funciones.js';
import type { FuncionesDeEmpresa } from '../../dominio/funciones-de-empresa.js';
import type { SaldosDeLaCartera } from '../../dominio/errores-de-funciones.js';
import type {
  AutorizacionDeFuncion,
  AutorizacionesDeFunciones,
  CredencialDeSegundaPersona,
  NovedadesDeAcceso,
  PersonasDeLaEmpresa,
} from '../puertos/puertos-de-autorizacion.js';
import type { ModulosParaEncender } from './revisor-al-encender.js';
import type { CandadoDeFunciones, FuncionesDeLaEmpresa } from '../puertos/puertos-de-funciones.js';
import type {
  ConsultasParaApagar,
  ConteoDeCambioDeControl,
  ConteoReemplazado,
  InventariosPeriodicosDeLaEmpresa,
} from '../puertos/puertos-para-apagar.js';
import type {
  ConsultaDeAccesosPerdidos,
  ConsultasDeAutorizantes,
  PerdidaDeAcceso,
} from '../puertos/puertos-de-autorizaciones.js';

/** Las cuatro funciones encendidas: lo que casi toda prueba de un caso de uso necesita. */
export const TODO_ENCENDIDO: FuncionesDeEmpresa = {
  caja: true,
  credito: true,
  cartera: true,
  controlDeExistencias: true,
};

/** El guardia de las pruebas de los casos de uso: con todas las funciones encendidas y la unidad de trabajo en memoria. */
export function guardiaDePrueba(
  unidadDeTrabajo: UnidadDeTrabajo = new UnidadDeTrabajoEnMemoria(),
  funciones: FuncionesEnMemoria = new FuncionesEnMemoria(TODO_ENCENDIDO),
): GuardiaDeFunciones {
  return new GuardiaDeFunciones({
    unidadDeTrabajo,
    funciones,
    candado: new CandadoEnMemoria(),
  });
}

/** La fila de funciones en memoria; `null` es «la fila falta». */
export class FuncionesEnMemoria implements FuncionesDeLaEmpresa {
  constructor(public actuales: FuncionesDeEmpresa | null) {}

  async leer(): Promise<FuncionesDeEmpresa | null> {
    return this.actuales;
  }

  async guardar(funciones: FuncionesDeEmpresa): Promise<void> {
    this.actuales = funciones;
  }
}

/** Si Bancos está activo en la cuenta; por omisión sí. */
export class ModulosParaEncenderEnMemoria implements ModulosParaEncender {
  constructor(
    public bancos = true,
    public inventarios = true,
  ) {}

  async bancosActivo(): Promise<boolean> {
    return this.bancos;
  }

  async inventariosActivo(): Promise<boolean> {
    return this.inventarios;
  }
}

/** Anota en qué orden se tomó el candado y se leyó, para probar que el candado va primero. */
export class CandadoEnMemoria implements CandadoDeFunciones {
  readonly orden: string[] = [];

  async tomarCompartido(): Promise<void> {
    this.orden.push('compartido');
  }

  async tomarDelDineroGuardado(): Promise<void> {
    this.orden.push('dinero-guardado');
  }

  async tomarExclusivo(): Promise<void> {
    this.orden.push('exclusivo');
  }
}

/** Lo que hay en la empresa, para decidir si se puede apagar algo. Todo vacío por omisión. */
export class ConsultasParaApagarEnMemoria implements ConsultasParaApagar {
  turnos = 0;
  enTransito = 0;
  sinRetirar = 0;
  descargas = 0;
  existencias = false;
  saldos: SaldosDeLaCartera = { porCobrarCentavos: 0, aFavorCentavos: 0, clientes: 0 };

  pedidosPorCobrar = 0;
  turnosAbiertos = async () => this.turnos;
  pedidosPorCobrarEnTurno = async () => this.pedidosPorCobrar;
  movimientosEnTransito = async () => this.enTransito;
  cajasConEfectivoSinRetirar = async () => this.sinRetirar;
  descargasPendientes = async () => this.descargas;
  hayExistencias = async () => this.existencias;
  saldosDeLaCartera = async () => this.saldos;
}

export class InventariosPeriodicosEnMemoria implements InventariosPeriodicosDeLaEmpresa {
  readonly conteos: ConteoDeCambioDeControl[] = [];

  async registrarCambioDeControl(conteo: ConteoDeCambioDeControl): Promise<ConteoReemplazado | null> {
    const previo = this.conteos.find((c) => c.fecha === conteo.fecha);
    this.conteos.push(conteo);
    if (!previo) return null;
    return { id: 'conteo-previo', ...previo };
  }
}

export class AutorizacionesEnMemoria implements AutorizacionesDeFunciones {
  readonly registradas: AutorizacionDeFuncion[] = [];

  async registrar(autorizacion: AutorizacionDeFuncion): Promise<string> {
    this.registradas.push(autorizacion);
    return `autorizacion-${this.registradas.length}`;
  }
}

/** Quién tiene el permiso y quién se identifica con qué contraseña (`usuario:contrasena` → id). */
export class PersonasEnMemoria implements PersonasDeLaEmpresa {
  constructor(
    public usuariosConPermiso: string[],
    private readonly credenciales: Record<string, string> = {},
  ) {}

  async conElPermiso(): Promise<string[]> {
    return this.usuariosConPermiso;
  }

  async verificarCredencial({ usuario, contrasena }: CredencialDeSegundaPersona): Promise<string | null> {
    return this.credenciales[`${usuario}:${contrasena}`] ?? null;
  }
}

/** Quiénes dejaron de poder autorizar; por omisión nadie. Anota lo que se le preguntó. */
export class PerdidasDeAccesoEnMemoria implements Pick<ConsultasDeAutorizantes, 'perdidasDeAccesoEnLosUltimosDias'> {
  perdidas: PerdidaDeAcceso[] = [];
  preguntadas: ConsultaDeAccesosPerdidos[] = [];

  async perdidasDeAccesoEnLosUltimosDias(consulta: ConsultaDeAccesosPerdidos): Promise<PerdidaDeAcceso[]> {
    this.preguntadas.push(consulta);
    return this.perdidas;
  }
}

/** Quiénes son recientes como autorizantes; por omisión nadie. */
export class NovedadesDeAccesoEnMemoria implements NovedadesDeAcceso {
  recientes = new Set<string>();

  async huboNovedadReciente({ usuarioId }: { usuarioId: string }): Promise<boolean> {
    return this.recientes.has(usuarioId);
  }
}
