import { RecursoDuplicado, RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { ControlLecheroDto, OrdenoDto } from '../aplicacion/dto/leche.dto.js';
import type { ConsultasDeLeche, DatosParaElBalanceDeLeche } from '../aplicacion/puertos/consultas-de-leche.js';
import type { PermisosDelOperador } from '../aplicacion/puertos/eventos-de-jornadas.js';
import type { ConfiguracionDeLeche, RegimenDeLaEmpresa } from '../aplicacion/puertos/referencias-de-leche.js';
import type {
  ControlGuardado,
  OrdenoGuardado,
  RepositorioControlesLecheros,
  RepositorioOrdenos,
} from '../aplicacion/puertos/repositorio-de-leche.js';
import type { ControlLechero, ControlLecheroId } from '../dominio/control-lechero.js';
import type { Ordeno, OrdenoId } from '../dominio/ordeno.js';

/** Los ordeños de la prueba, en un mapa; chocan como en la base: por finca, fecha, turno y especie. */
export class OrdenosEnMemoria implements RepositorioOrdenos {
  readonly registros = new Map<string, Ordeno>();

  constructor(public registradoPor: string | null = null) {}

  async buscar(id: OrdenoId): Promise<Ordeno | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async buscarPorClave(claveDeCaptura: string): Promise<OrdenoGuardado | null> {
    const ordeno = [...this.registros.values()].find((o) => o.instantanea().claveDeCaptura === claveDeCaptura);
    return ordeno ? { ordeno, registradoPor: this.registradoPor } : null;
  }

  async agregar(ordeno: Ordeno): Promise<boolean> {
    const { localidadId, fecha, turno, especie, claveDeCaptura } = ordeno.instantanea();
    if (claveDeCaptura && (await this.buscarPorClave(claveDeCaptura))) return false;
    const choca = [...this.registros.values()].some((otro) => {
      const propias = otro.instantanea();
      return (
        propias.localidadId === localidadId &&
        propias.fecha === fecha &&
        propias.turno === turno &&
        propias.especie === especie
      );
    });
    if (choca) throw new RecursoDuplicado('Esa finca ya tiene un ordeño de esa especie en ese día y turno.');
    this.registros.set(ordeno.id.valor, ordeno);
    return true;
  }

  async guardar(ordeno: Ordeno): Promise<void> {
    this.registros.set(ordeno.id.valor, ordeno);
  }

  async eliminar(ordeno: Ordeno): Promise<void> {
    this.registros.delete(ordeno.id.valor);
  }
}

/** Los controles lecheros de la prueba; `registradoPor` hace de usuario de la transacción. */
export class ControlesEnMemoria implements RepositorioControlesLecheros {
  readonly registros = new Map<string, ControlLechero>();

  constructor(public registradoPor: string | null = null) {}

  async buscar(id: ControlLecheroId): Promise<ControlLechero | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async buscarPorClave(claveDeCaptura: string): Promise<ControlGuardado | null> {
    const control = [...this.registros.values()].find((c) => c.instantanea().claveDeCaptura === claveDeCaptura);
    return control ? { control, registradoPor: this.registradoPor } : null;
  }

  async agregar(control: ControlLechero): Promise<boolean> {
    const { hembraId, fecha, claveDeCaptura } = control.instantanea();
    const choca = [...this.registros.values()].some((otro) => {
      const propias = otro.instantanea();
      return (
        (propias.hembraId === hembraId && propias.fecha === fecha) ||
        (claveDeCaptura && propias.claveDeCaptura === claveDeCaptura)
      );
    });
    if (choca) return false;
    this.registros.set(control.id.valor, control);
    return true;
  }

  async guardar(control: ControlLechero): Promise<void> {
    this.registros.set(control.id.valor, control);
  }

  async eliminar(control: ControlLechero): Promise<void> {
    this.registros.delete(control.id.valor);
  }
}

/** Lo que leen las pantallas, armado con las entidades guardadas en memoria. */
export class ConsultasDeLecheEnMemoria implements ConsultasDeLeche {
  constructor(
    private readonly ordenos: OrdenosEnMemoria,
    private readonly controles: ControlesEnMemoria,
  ) {}

  async obtenerOrdeno(ordenoId: string): Promise<OrdenoDto> {
    const ordeno = this.ordenos.registros.get(ordenoId);
    if (!ordeno) throw new RecursoNoEncontrado('El ordeño');
    const { id, empresaId, entregas, ...datos } = ordeno.instantanea();
    return { ...datos, id: id.valor, entregas: entregas.map((e, indice) => ({ id: `entrega-${indice}`, ...e })) };
  }

  async listarOrdenos(): Promise<OrdenoDto[]> {
    return Promise.all([...this.ordenos.registros.keys()].map((id) => this.obtenerOrdeno(id)));
  }

  async obtenerControl(controlId: string): Promise<ControlLecheroDto> {
    const control = this.controles.registros.get(controlId);
    if (!control) throw new RecursoNoEncontrado('El control lechero');
    const { id, empresaId, claveDeCaptura, ...datos } = control.instantanea();
    return { ...datos, id: id.valor, arete: null };
  }

  async listarControles(): Promise<ControlLecheroDto[]> {
    return Promise.all([...this.controles.registros.keys()].map((id) => this.obtenerControl(id)));
  }

  async controlesDeLaJornada(jornadaId: string): Promise<ControlLecheroDto[]> {
    return (await this.listarControles()).filter((control) => control.jornadaId === jornadaId);
  }

  async paraElBalance(): Promise<DatosParaElBalanceDeLeche> {
    return { ordenos: [], entregas: [], controles: [], fincas: new Map() };
  }
}

/** El régimen y el control por hembra de la prueba: fijos. */
export class RegimenFijo implements RegimenDeLaEmpresa {
  constructor(public general = true) {}

  async esGeneral(): Promise<boolean> {
    return this.general;
  }
}

export class ConfiguracionDeLecheFija implements ConfiguracionDeLeche {
  constructor(public controlEncendido = true) {}

  async controlPorHembra(): Promise<boolean> {
    return this.controlEncendido;
  }
}

/** Los permisos del operador de la prueba: solo los que se le den. */
export class PermisosFijos implements PermisosDelOperador {
  constructor(public permitidos: string[] = []) {}

  async tiene(_operador: Operador, permiso: string): Promise<boolean> {
    return this.permitidos.includes(permiso);
  }
}
