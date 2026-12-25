import {
  AuditoriaEnMemoria,
  PublicadorEventosEnMemoria,
  RelojFijo,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { DependenciasDeConteos } from '../aplicacion/apoyo/conteos/dependencias-de-conteos.js';
import { guardiaDePrueba } from '../aplicacion/funciones/dobles-de-funciones.soporte.js';
import type {
  AnulacionDeAjusteDeConteo,
  ConteoNuevo,
  FilaDeAjusteDeConteo,
  FilaDeConteo,
} from '../aplicacion/puertos/puertos-de-conteos.js';
import type { AjusteDeConteo } from '../dominio/conteos/ajuste-de-conteo.js';
import type { ConteoDeValores } from '../dominio/conteos/conteo.js';
import type { AjusteVigente } from '../dominio/conteos/papeles-atrasados.js';
import { AutoaprobacionNoPermitida } from '../dominio/errores-de-autorizaciones.js';

export const HOY_DEL_CONTEO = '2027-01-31';

/** Los ajustes vigentes que ven las ventas, los cobros y los depósitos: la fecha que la prueba quiera. */
export class AjustesVigentesEnMemoria {
  /** Sin `creadoEn`, el ajuste es posterior a todo lo anotado. */
  vigentes: Array<Omit<AjusteVigente, 'creadoEn'> & { creadoEn?: Date }> = [];

  desde = async (fecha: string): Promise<AjusteVigente[]> =>
    this.vigentes
      .filter((ajuste) => ajuste.fecha >= fecha)
      .map((ajuste) => ({ creadoEn: new Date('2999-01-01'), ...ajuste }));
}

export class ConteosEnMemoria {
  readonly conteos: Array<ConteoNuevo & ConteoDeValores> = [];
  /** Quien registra el siguiente conteo, como lo haría la base. */
  registra = '';
  hoy = HOY_DEL_CONTEO;

  async agregar(conteo: ConteoNuevo) {
    const contadoEn = `${conteo.fecha}T10:00:${String(this.conteos.length).padStart(2, '0')}.000Z`;
    this.conteos.push({ ...conteo, contadoEn, registradoPorId: this.registra });
  }

  async porClave(clave: string) {
    return this.conteos.find((c) => c.claveDeIdempotencia === clave) ?? null;
  }

  async buscar(id: string): Promise<FilaDeConteo | null> {
    const conteo = this.conteos.find((c) => c.id === id);
    return conteo ? { conteo, registradoPor: null } : null;
  }

  async listar() {
    const filas = [...this.conteos].reverse().map((conteo) => ({ conteo, registradoPor: null }));
    return { filas, total: filas.length };
  }

  ultimoId = async () => this.conteos.at(-1)?.id ?? null;
  fechaDelPrimero = async () => this.conteos[0]?.fecha ?? null;

  async esElPrimeroDeSuMes({ fecha, contadoEn }: ConteoDeValores) {
    return !this.conteos.some((c) => c.fecha.slice(0, 7) === fecha.slice(0, 7) && c.contadoEn < contadoEn);
  }
}

type Guardado = AjusteDeConteo & { anulacion: AnulacionDeAjusteDeConteo | null; registradoPorId: string };

export class AjustesDeConteoEnMemoria {
  readonly ajustes: Guardado[] = [];
  registra = '';

  async agregar(ajustes: readonly AjusteDeConteo[]) {
    this.ajustes.push(...ajustes.map((a) => ({ ...a, anulacion: null, registradoPorId: this.registra })));
  }

  async bloquear(id: string) {
    return this.ajustes.find((a) => a.id === id) ?? null;
  }

  async marcarAnulado(id: string, anulacion: AnulacionDeAjusteDeConteo) {
    Object.assign((await this.bloquear(id))!, { estado: 'anulado', anulacion });
  }

  async deLosConteos(conteoIds: readonly string[]): Promise<FilaDeAjusteDeConteo[]> {
    return this.ajustes
      .filter((a) => conteoIds.includes(a.conteoId))
      .map(({ anulacion, registradoPorId, ...ajuste }) => ({
        ...{ ajuste, registradoPorId, registradoPor: null },
        anulacion: anulacion && { fecha: anulacion.fecha, motivo: anulacion.motivo },
      }));
  }

  async antecedentesDelSaldoInicial() {
    return {
      hayAjusteVigente: this.ajustes.some((a) => a.estado === 'vigente'),
      huboSaldoInicialAnulado: this.ajustes.some((a) => a.tipo === 'saldo_inicial' && a.estado === 'anulado'),
    };
  }
}

/** Los conteos y sus ajustes en memoria; el saldo, los cierres y quién más puede son los que la prueba quiera. */
export class EscenarioDeConteos {
  readonly conteos = new ConteosEnMemoria();
  readonly ajustes = new AjustesDeConteoEnMemoria();
  readonly auditoria = new AuditoriaEnMemoria();
  readonly publicador = new PublicadorEventosEnMemoria();
  readonly reloj = new RelojFijo(HOY_DEL_CONTEO);
  saldo = 60_000;
  menor: number | null = null;
  mesesCerrados: string[] = [];
  hayOtraPersona = false;
  permisos: string[] = [];

  private estadoDe(fecha: string) {
    const abierta = !this.mesesCerrados.includes(fecha.slice(0, 7));
    return { abierta, primerDiaAbierto: null, definitiva: false };
  }

  dependencias(): DependenciasDeConteos {
    return {
      guardia: guardiaDePrueba(),
      auditoria: this.auditoria,
      publicadorEventos: this.publicador,
      reloj: this.reloj,
      periodos: { estadoDe: async (_, fecha) => this.estadoDe(fecha) },
      conteos: this.conteos,
      ajustes: this.ajustes,
      dinero: {
        saldosAl: async () => ({ efectivoCentavos: this.saldo, chequesCentavos: 0 }),
        menorSaldo: async () => this.menor ?? this.saldo,
      },
      autorizantes: {
        exigirQueSePuedaAutoaprobar: async () => {
          if (this.hayOtraPersona) throw new AutoaprobacionNoPermitida();
        },
      },
      permisosDeUsuario: {
        enCuenta: async () => ({ roles: [], directos: this.permisos }),
      },
    };
  }
}
