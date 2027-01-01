import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { BanderasDeSaldo } from '../dominio/coherencia-de-la-carga.js';
import type {
  RelacionAnteriorAlCorte,
  SaldoInicialDto,
  TotalesDeProvisiones,
  TrabajadorParaSaldo,
} from '../aplicacion/dto/saldo-inicial.dto.js';
import type {
  AjustesDeLaCarga,
  CargaInicial,
  ConfiguracionDeLaCarga,
  ConsultasDeSaldosIniciales,
  EstadoDeLaCarga,
  PermisoDeMontos,
  RepositorioDeSaldosIniciales,
} from '../aplicacion/puertos/puertos-de-saldos-iniciales.js';
import { aCentavos, deCentavos } from '../../core/compartido/dominio/centavos.js';
import { fechaDeCorteDe, type SaldoInicial, type SaldoInicialId } from '../dominio/saldo-inicial.js';

/** La carga inicial que la prueba ajusta a su gusto. */
export class CargaInicialDePrueba implements CargaInicial {
  constructor(public estado: EstadoDeLaCarga = { fechaDeInicio: '2026-03-01', cerrada: false }) {}

  async obtener(_operador: Operador): Promise<EstadoDeLaCarga> {
    return this.estado;
  }
}

/** El permiso de montos que la prueba concede o quita. */
export class PermisoDeMontosDePrueba implements PermisoDeMontos {
  constructor(public concedido = true) {}

  async puedeVer(): Promise<boolean> {
    return this.concedido;
  }
}

/** Los ajustes de la carga que la prueba cambia a su gusto. */
export class ConfiguracionDeLaCargaDePrueba implements ConfiguracionDeLaCarga {
  constructor(
    public ajustes: AjustesDeLaCarga = {
      politicaDeIndemnizacion: 'fiscal',
      registraProvisiones: true,
      montosEnRevision: 'ninguno',
      topeDeDiasDeVacaciones: 30,
    },
  ) {}

  async leer(): Promise<AjustesDeLaCarga> {
    return this.ajustes;
  }
}

/** Una persona de prueba con su relación (la que existía al corte) y desde cuándo empezó. */
export interface PersonaDePrueba extends TrabajadorParaSaldo {
  relacion: RelacionAnteriorAlCorte | null;
  fechaDeInicio: string;
  /** Si la relación ya terminó, el día en que terminó. */
  fechaDeFin?: string;
}

/** Guarda los saldos iniciales en memoria y responde tanto de repositorio como de consultas. */
export class SaldosInicialesEnMemoria implements RepositorioDeSaldosIniciales, ConsultasDeSaldosIniciales {
  private readonly registros = new Map<string, SaldoInicial>();
  /** El último día de corte que se puso a todos los saldos. */
  corteReubicado: string | null = null;

  constructor(private readonly personas: PersonaDePrueba[] = []) {}

  async buscar(id: SaldoInicialId): Promise<SaldoInicial | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async existeDeLaRelacion(relacionId: string): Promise<boolean> {
    return [...this.registros.values()].some((saldo) => saldo.instantanea().relacionId === relacionId);
  }

  async agregar(saldo: SaldoInicial): Promise<void> {
    this.registros.set(saldo.id.valor, saldo);
  }

  async guardar(saldo: SaldoInicial): Promise<void> {
    this.registros.set(saldo.id.valor, saldo);
  }

  async eliminar(saldo: SaldoInicial): Promise<void> {
    this.registros.delete(saldo.id.valor);
  }

  async reubicar(fechaDeCorte: string): Promise<void> {
    this.corteReubicado = fechaDeCorte;
  }

  async listar(): Promise<SaldoInicialDto[]> {
    return [...this.registros.values()].map((saldo) => this.aDto(saldo));
  }

  async obtener(saldoId: string): Promise<SaldoInicialDto> {
    const saldo = this.registros.get(saldoId);
    if (!saldo) throw new RecursoNoEncontrado('El saldo inicial');
    return this.aDto(saldo);
  }

  async trabajadoresAlCorte(): Promise<TrabajadorParaSaldo[]> {
    return this.personas.filter(({ relacion }) => relacion).map(({ id, nombre, codigo }) => ({ id, nombre, codigo }));
  }

  async relacionAnteriorAlCorte(trabajadorId: string): Promise<RelacionAnteriorAlCorte | null> {
    const persona = this.personas.find(({ id }) => id === trabajadorId);
    if (!persona) throw new RecursoNoEncontrado('El trabajador');
    return persona.relacion;
  }

  async trabajadoresSinSaldo(): Promise<TrabajadorParaSaldo[]> {
    const conSaldo = new Set([...this.registros.values()].map((saldo) => saldo.instantanea().trabajadorId));
    return this.personas
      .filter(({ id, relacion }) => relacion && !conSaldo.has(id))
      .map(({ id, nombre, codigo }) => ({ id, nombre, codigo }));
  }

  /** Las aprobadas terminadas antes de la fecha que la prueba declara. */
  anteriores: { cantidad: number; primera: string } | null = null;

  async planillasAprobadasAntesDe() {
    return this.anteriores;
  }

  async conteoDeLaRevision(): Promise<{ saldos: number; sinSaldo: number }> {
    return { saldos: this.registros.size, sinSaldo: (await this.trabajadoresSinSaldo()).length };
  }

  /** La prueba da por terminada la relación de una persona el día indicado. */
  terminarRelacion(trabajadorId: string, fechaDeFin: string): void {
    const persona = this.personas.find(({ id }) => id === trabajadorId);
    if (persona) persona.fechaDeFin = fechaDeFin;
  }

  async saldosConRelacionDesde(fecha: string): Promise<number> {
    const relaciones = new Map(this.personas.map((persona) => [persona.id, persona]));
    const corte = fechaDeCorteDe(fecha);
    return [...this.registros.values()].filter((saldo) => {
      const persona = relaciones.get(saldo.instantanea().trabajadorId);
      return (persona?.fechaDeInicio ?? '') >= fecha || (persona?.fechaDeFin ?? '9999-12-31') < corte;
    }).length;
  }

  /** Las personas que la prueba declara invisibles para el operador (alcance), por id. */
  invisibles = new Set<string>();

  async banderasDeLaRevision(_corte: string, topeDeDias: number): Promise<BanderasDeSaldo[]> {
    return [...this.registros.values()].map((saldo) => {
      const d = saldo.instantanea();
      const cero = (monto: string) => aCentavos(monto) === 0;
      return {
        trabajadorId: d.trabajadorId,
        sinProvisiones:
          (!cero(d.ordinarioDesdeDic) || !cero(d.ordinarioDesdeJul)) &&
          [d.provisionAguinaldo, d.provisionBono14, d.provisionVacaciones, d.provisionIndemnizacion].every(cero),
        sinAguinaldoPendiente: cero(d.aguinaldoPendientePeriodoAnterior),
        sinBono14Pendiente: cero(d.bono14PendientePeriodoAnterior),
        vacacionesSinPromedio: !cero(d.diasDeVacacionesPendientes) && cero(d.promedioDiarioDeVacaciones),
        vacacionesSobreElTope: aCentavos(d.diasDeVacacionesPendientes) > topeDeDias * 100,
        sinPromedioDeSeisMeses: cero(d.promedioUltimos6Meses),
        conIndemnizacion: !cero(d.provisionIndemnizacion),
        conIsr: !cero(d.isrRetenidoEnElAnio),
        ordinarioDicEnCero: false,
        ordinarioJulEnCero: false,
        provisionAguinaldoNoCuadra: false,
        provisionBono14NoCuadra: false,
        diasSuspendidosSinDeclarar: false,
      };
    });
  }

  async trabajadoresPorId(ids: readonly string[]): Promise<TrabajadorParaSaldo[]> {
    return this.personas
      .filter(({ id }) => ids.includes(id) && !this.invisibles.has(id))
      .map(({ id, nombre, codigo }) => ({ id, nombre, codigo }));
  }

  async totalesVisibles(): Promise<TotalesDeProvisiones> {
    return this.sumar((saldo) => !this.invisibles.has(saldo.instantanea().trabajadorId));
  }

  async totalesDeLaEmpresa(): Promise<TotalesDeProvisiones> {
    return this.sumar(() => true);
  }

  private sumar(incluir: (saldo: SaldoInicial) => boolean): TotalesDeProvisiones {
    const saldos = [...this.registros.values()].filter(incluir).map((saldo) => saldo.instantanea());
    const suma = (campo: 'provisionAguinaldo' | 'provisionBono14' | 'provisionVacaciones' | 'provisionIndemnizacion') =>
      deCentavos(saldos.reduce((total, saldo) => total + aCentavos(saldo[campo]), 0));
    return {
      saldos: saldos.length,
      aguinaldo: suma('provisionAguinaldo'),
      bono14: suma('provisionBono14'),
      vacaciones: suma('provisionVacaciones'),
      indemnizacion: suma('provisionIndemnizacion'),
    };
  }

  private antiguedadDe(trabajadorId: string): string {
    return this.personas.find(({ id }) => id === trabajadorId)?.fechaDeInicio ?? '';
  }

  private aDto(saldo: SaldoInicial): SaldoInicialDto {
    const { id, empresaId, localidadId, grupoDePagoId, ...datos } = saldo.instantanea();
    const persona = this.personas.find(({ id: personaId }) => personaId === datos.trabajadorId);
    return {
      ...datos,
      id: id.valor,
      trabajadorNombre: persona?.nombre ?? '',
      trabajadorCodigo: persona?.codigo ?? '',
      fechaDeInicioDeLaRelacion: persona?.fechaDeInicio ?? '',
      antiguedadDesde: this.antiguedadDe(datos.trabajadorId),
    };
  }
}
