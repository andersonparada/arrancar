import type { Conciliatoria } from '../dominio/cierre/conciliatorias.js';
import type { CorregidoDespues } from '../dominio/cierre/lo-corregido-despues.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { PropositoDeSaldos, RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import type { Reprocesador } from '../aplicacion/casos-uso/cierre/dependencias-de-cierre.js';
import type { ResultadoDeReproceso } from '../aplicacion/dto/hecho.dto.js';
import type { SaldosDeLosModulos, SaldosDeUnModulo } from '../aplicacion/puertos/puertos-de-apertura.js';
import type {
  ConsultasDelCierre,
  CuentaSinEnlace,
  DatosDelCierre,
  NumeracionDelDiario,
  PeriodoBloqueado,
  PeriodoListado,
  PeriodosDelCierre,
  ResumenDelMes,
  SaldoDeCuentaEnElPeriodo,
  SaldosDePeriodo,
} from '../aplicacion/puertos/puertos-de-cierre.js';
import type { ResolutorDeEnlaces } from '../aplicacion/puertos/puertos-de-hechos.js';
import { fechasDeClave } from '../dominio/cierre/calendario-de-cierre.js';
import { Periodo, type ClaveDePeriodo } from '../dominio/periodo.js';

const llave = ({ ejercicio, mes }: ClaveDePeriodo) => `${ejercicio}-${mes}`;

/** Los períodos de una sola empresa, en memoria, con las mismas reglas de orden que el disparador de la base. */
export class PeriodosDelCierreEnMemoria implements PeriodosDelCierre {
  readonly filas = new Map<string, PeriodoListado>();

  async asegurarMeses(claves: readonly ClaveDePeriodo[]): Promise<void> {
    for (const clave of claves) {
      if (this.filas.has(llave(clave))) continue;
      this.filas.set(llave(clave), {
        ...clave,
        ...fechasDeClave(clave),
        estado: 'abierto',
        vecesReabierto: 0,
        definitivoPor: null,
        cerradoEn: null,
        cerradoPor: null,
        motivoDeCierre: null,
      });
    }
  }

  async bloquear(clave: ClaveDePeriodo): Promise<PeriodoBloqueado | null> {
    const fila = this.filas.get(llave(clave));
    if (!fila) return null;
    const periodo = Periodo.reconstruir({ ...fila });
    const constancia = fila.cerradoEn
      ? { cerradoEn: fila.cerradoEn, cerradoPor: fila.cerradoPor, motivoDeCierre: fila.motivoDeCierre, revision: null }
      : null;
    return { periodo, constancia };
  }

  async primerAbiertoAnterior({ ejercicio, mes }: ClaveDePeriodo): Promise<ClaveDePeriodo | null> {
    const abiertos = [...this.filas.values()]
      .filter((fila) => fila.ejercicio === ejercicio && fila.mes < mes && fila.estado === 'abierto')
      .sort((a, b) => a.mes - b.mes);
    return abiertos[0] ? { ejercicio, mes: abiertos[0].mes } : null;
  }

  async ultimoNoAbierto(): Promise<ClaveDePeriodo | null> {
    const cerrados = [...this.filas.values()]
      .filter((fila) => fila.estado !== 'abierto')
      .sort((a, b) => b.ejercicio - a.ejercicio || b.mes - a.mes);
    return cerrados[0] ? { ejercicio: cerrados[0].ejercicio, mes: cerrados[0].mes } : null;
  }

  async marcarCerrado(clave: ClaveDePeriodo, datos: DatosDelCierre): Promise<void> {
    const fila = this.filas.get(llave(clave))!;
    this.filas.set(llave(clave), {
      ...fila,
      estado: 'cerrado',
      cerradoEn: datos.ahora,
      cerradoPor: datos.usuarioId,
      motivoDeCierre: datos.motivo,
    });
  }

  async marcarReabierto(clave: ClaveDePeriodo): Promise<void> {
    const fila = this.filas.get(llave(clave))!;
    this.filas.set(llave(clave), {
      ...fila,
      estado: 'abierto',
      cerradoEn: null,
      cerradoPor: null,
      motivoDeCierre: null,
      vecesReabierto: fila.vecesReabierto + 1,
    });
  }

  async marcarDefinitivo(clave: ClaveDePeriodo, _impresionId: string): Promise<void> {
    const fila = this.filas.get(llave(clave))!;
    if (fila.estado === 'cerrado')
      this.filas.set(llave(clave), { ...fila, estado: 'definitivo', definitivoPor: 'impresion' });
  }

  async listar(): Promise<PeriodoListado[]> {
    return [...this.filas.values()];
  }

  /** La prueba deja un período con ese estado (por ejemplo `definitivo`). */
  poner(clave: ClaveDePeriodo, estado: PeriodoListado['estado']): void {
    const fila = this.filas.get(llave(clave))!;
    this.filas.set(llave(clave), { ...fila, estado, cerradoEn: new Date(), definitivoPor: 'impresion' });
  }
}

/** Los saldos por cuenta que la prueba dice que movió cada mes. */
export class SaldosDePeriodoEnMemoria implements SaldosDePeriodo {
  /** Lo que `calcular` devuelve para cualquier mes. */
  delMes: SaldoDeCuentaEnElPeriodo[] = [{ cuentaId: 'cuenta-1', debeCentavos: 10000, haberCentavos: 10000 }];
  readonly guardados = new Map<string, SaldoDeCuentaEnElPeriodo[]>();

  async calcular(): Promise<SaldoDeCuentaEnElPeriodo[]> {
    return this.delMes;
  }

  async guardar(clave: ClaveDePeriodo, saldos: readonly SaldoDeCuentaEnElPeriodo[]): Promise<void> {
    this.guardados.set(llave(clave), [...saldos]);
  }

  async obtener(clave: ClaveDePeriodo): Promise<SaldoDeCuentaEnElPeriodo[]> {
    return this.guardados.get(llave(clave)) ?? [];
  }

  async borrar(clave: ClaveDePeriodo): Promise<void> {
    this.guardados.delete(llave(clave));
  }
}

/** Cuenta cuántas partidas numeró y quitó el cierre. */
export class DiarioEnMemoria implements NumeracionDelDiario {
  readonly numerados: string[] = [];
  readonly quitados: string[] = [];

  async numerar(clave: ClaveDePeriodo): Promise<number> {
    this.numerados.push(llave(clave));
    return 3;
  }

  async quitarNumeros(clave: ClaveDePeriodo): Promise<number> {
    this.quitados.push(llave(clave));
    return 3;
  }
}

/** Lo que la prueba dice que encontraron las consultas de la revisión; todo en cero por omisión. */
export class ConsultasDelCierreFijas implements ConsultasDelCierre {
  resumen: ResumenDelMes = { partidas: 3, debeCentavos: 30000, haberCentavos: 30000 };
  mayor = new Map<string, number>();
  hechosSinResolverEnElMes = 0;
  sinHecho = 0;
  sinContabilizar = 0;
  tardios = 0;
  reversas = 0;
  manuales = 0;

  async resumenDelMes(): Promise<ResumenDelMes> {
    return this.resumen;
  }

  async mayorAlCierre(_clave: ClaveDePeriodo, cuentaIds: readonly string[]): Promise<Map<string, number>> {
    return new Map(cuentaIds.map((id) => [id, this.mayor.get(id) ?? 0]));
  }

  async hechosSinResolver(): Promise<number> {
    return this.hechosSinResolverEnElMes;
  }

  async eventosSinHecho(): Promise<number> {
    return this.sinHecho;
  }

  async partidasSinContabilizar(): Promise<number> {
    return this.sinContabilizar;
  }

  async registrosTardios(): Promise<number> {
    return this.tardios;
  }

  notasAntiguas = 0;

  async hechosConAviso(): Promise<number> {
    return this.notasAntiguas;
  }

  /** Las cuentas sin enlace donde quedó algo de un rol. */
  viejas: CuentaSinEnlace[] = [];

  async cuentasSinEnlaceConRol(): Promise<CuentaSinEnlace[]> {
    return this.viejas;
  }

  async reversasEnCuentas(): Promise<number> {
    return this.reversas;
  }

  async manualesEnCuentasDeControl(): Promise<number> {
    return this.manuales;
  }

  corregidos: CorregidoDespues[] = [];

  async corregidoDespuesDe(): Promise<CorregidoDespues[]> {
    return this.corregidos;
  }

  conciliatorias: Conciliatoria[] = [];

  async conciliatoriasAlCorte(): Promise<Conciliatoria[]> {
    return this.conciliatorias;
  }
}

/** Lo que los módulos dicen de sus saldos en una cuadratura. */
export class ModulosFijos implements SaldosDeLosModulos {
  respuestas: SaldosDeUnModulo[] = [];

  async preguntar(_operador: Operador, _datos: { fecha: string; proposito: PropositoDeSaldos }) {
    return this.respuestas;
  }
}

/** Los enlaces que la prueba declara: rol → cuenta (sin llaves). */
export class EnlacesFijos implements ResolutorDeEnlaces {
  constructor(public cuentas: Partial<Record<RolDeCuenta, string>> = {}) {}

  async cuentaDe(rol: RolDeCuenta): Promise<string | null> {
    return this.cuentas[rol] ?? null;
  }
}

/** Un reproceso que no hace nada, y cuenta cuántas veces se pidió. */
export class ReprocesadorFijo implements Reprocesador {
  llamadas = 0;
  resultado: ResultadoDeReproceso = {
    revisados: 0,
    contabilizados: 0,
    sinPartida: 0,
    anterioresAlInicio: 0,
    conError: 0,
  };

  async ejecutar(): Promise<ResultadoDeReproceso> {
    this.llamadas += 1;
    return this.resultado;
  }
}
