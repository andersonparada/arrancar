import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import { cuadrarConElMayor, type SaldoDeAuxiliarEnlazado } from '../../../dominio/cierre/cuadratura.js';
import { corteDeConciliatorias } from '../../../dominio/cierre/conciliatorias.js';
import { fechasDeClave } from '../../../dominio/cierre/calendario-de-cierre.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';
import type { ClaveDePeriodo } from '../../../dominio/periodo.js';
import { EnlazadorDeSaldos } from './enlazador-de-saldos.js';
import { hallazgosDeCuadratura } from './hallazgos-de-cuadratura.js';
import { hallazgosDeSaldosPorRevertir, rolesPorRevertir } from './hallazgos-de-saldos-por-revertir.js';
import { hallazgoDeReversas, hallazgoDeSaldoPendiente, hallazgosDePendientes } from './hallazgos-del-mes.js';
import type { DependenciasDeCierre } from './dependencias-de-cierre.js';
import { RevisorDePuentes } from './revisor-de-puentes.js';
import { RevisorDelEjercicio } from './revisor-del-ejercicio.js';

type Especiales = Record<'puente' | 'porRegularizar' | 'ajustes' | 'ivaPorRectificar' | 'retenciones', string | null>;

const REGLAS_DE_SALDO = [
  {
    codigo: 'puente_de_apertura_con_saldo',
    clave: 'puente',
    motivo: 'La puente de apertura debe quedar en cero: lo que sobra es una diferencia de la carga inicial.',
  },
  {
    codigo: 'apertura_por_regularizar_con_saldo',
    clave: 'porRegularizar',
    motivo:
      'Es lo que el contador debe regularizar contra su causa (una compra que ya estaba en los saldos iniciales, un error del año o de años anteriores, o una condonación).',
  },
  {
    codigo: 'retenciones_de_apertura_con_saldo',
    clave: 'retenciones',
    motivo:
      'Son retenciones de la apertura que no se sabe si se enteraron: el contador debe enterarlas o regularizarlas.',
  },
] as const;

const mayorPorRol = (cuentas: ReadonlyMap<RolDeCuenta, string>, mayor: ReadonlyMap<string, number>) =>
  new Map([...cuentas].map(([rol, cuentaId]) => [rol, mayor.get(cuentaId) ?? 0]));

const unicos = (ids: Array<string | null>): string[] => [...new Set(ids.filter((id): id is string => id !== null))];

const delAjuste = (especiales: Especiales): string[] => unicos([especiales.ajustes, especiales.ivaPorRectificar]);

/** Las cuentas cuyo mayor se lee: las de los auxiliares, las especiales y las de los roles que un módulo dejó de registrar. */
const idsDeLasCuentas = (datos: {
  saldos: readonly SaldoDeAuxiliarEnlazado[];
  especiales: Especiales;
  porRevertir: ReadonlyMap<RolDeCuenta, string>;
}): string[] =>
  unicos([
    ...datos.saldos.map(({ cuentaId }) => cuentaId),
    ...Object.values(datos.especiales),
    ...datos.porRevertir.values(),
  ]);

/**
 * Lo que la revisión del cierre dice de las cuentas: las cuadraturas contra lo que informan los módulos, las puentes
 * y la transitoria de apertura, las reversas de ejercicios cerrados y lo que cada módulo dejó pendiente (§3.7).
 */
export class RevisorDeCuentas {
  private readonly enlazador: EnlazadorDeSaldos;
  private readonly delEjercicio: RevisorDelEjercicio;
  private readonly puentes: RevisorDePuentes;

  constructor(private readonly dependencias: DependenciasDeCierre) {
    this.enlazador = new EnlazadorDeSaldos(dependencias.enlaces);
    this.delEjercicio = new RevisorDelEjercicio(dependencias);
    this.puentes = new RevisorDePuentes(dependencias);
  }

  async revisar(operador: Operador, clave: ClaveDePeriodo): Promise<HallazgoDeCierre[]> {
    const { consultas, modulos } = this.dependencias;
    const respuestas = await modulos.preguntar(operador, {
      fecha: fechasDeClave(clave).hasta,
      proposito: 'cuadratura',
    });
    const saldos = await this.enlazador.enlazar(respuestas);
    const especiales = await this.cuentasEspeciales();
    const porRevertir = await this.cuentasPorRevertir(respuestas);
    const ids = idsDeLasCuentas({ saldos, especiales, porRevertir });
    const mayor = await consultas.mayorAlCierre(clave, ids);
    const etiquetas = await this.etiquetasDe(ids);
    return [
      ...(await this.deLaCuadratura({ clave, saldos, mayor, etiquetas })),
      ...this.deLasEspeciales({ especiales, mayor, etiquetas }),
      ...hallazgoDeReversas(await consultas.reversasEnCuentas(clave, delAjuste(especiales))),
      ...(await this.delEjercicio.revisar(operador, { clave, saldos })),
      ...(await this.puentes.revisar(operador, { clave, saldos })),
      ...hallazgosDePendientes(
        respuestas.map(({ saldos: s }) => ({ nombre: s.nombreDelModulo, pendientes: s.pendientes })),
      ),
      ...hallazgosDeSaldosPorRevertir(respuestas, mayorPorRol(porRevertir, mayor)),
    ];
  }

  /** La cuenta enlazada de cada rol que un módulo dejó de registrar (sin llave). */
  private async cuentasPorRevertir(respuestas: Parameters<typeof rolesPorRevertir>[0]) {
    const cuentas = new Map<RolDeCuenta, string>();
    for (const rol of rolesPorRevertir(respuestas)) {
      const cuentaId = await this.dependencias.enlaces.cuentaDe(rol, null);
      if (cuentaId !== null) cuentas.set(rol, cuentaId);
    }
    return cuentas;
  }

  /** El código y el nombre de cada cuenta, para que los mensajes digan de cuál hablan. */
  private async etiquetasDe(ids: readonly string[]): Promise<Map<string, string>> {
    const cuentas = await this.dependencias.cuentas.buscarVarias(ids);
    return new Map(cuentas.map((cuenta) => [cuenta.id.valor, `${cuenta.codigo} ${cuenta.instantanea().nombre}`]));
  }

  private async deLaCuadratura(datos: {
    clave: ClaveDePeriodo;
    saldos: SaldoDeAuxiliarEnlazado[];
    mayor: Map<string, number>;
    etiquetas: Map<string, string>;
  }): Promise<HallazgoDeCierre[]> {
    const { clave, saldos, mayor, etiquetas } = datos;
    const corte = fechasDeClave(clave).hasta;
    const conciliatorias = await this.dependencias.consultas.conciliatoriasAlCorte(
      corteDeConciliatorias(corte, saldos),
    );
    const resultado = cuadrarConElMayor(saldos, mayor, conciliatorias);
    const explicaciones = await this.explicacionesDe(clave, resultado.diferencias.length > 0);
    return hallazgosDeCuadratura(resultado, { etiquetas, explicaciones, corte });
  }

  /** Lo que puede explicar lo que no cuadra; si todo cuadra no se pregunta. */
  private async explicacionesDe(clave: ClaveDePeriodo, hayDiferencias: boolean) {
    const { consultas } = this.dependencias;
    if (!hayDiferencias) return { manualesEnCuentasDeControl: 0, registrosTardios: 0, corregidos: [] };
    return {
      manualesEnCuentasDeControl: await consultas.manualesEnCuentasDeControl(clave),
      registrosTardios: await consultas.registrosTardios(clave),
      corregidos: await consultas.corregidoDespuesDe(fechasDeClave(clave).hasta),
    };
  }

  private deLasEspeciales(datos: {
    especiales: Especiales;
    mayor: Map<string, number>;
    etiquetas: Map<string, string>;
  }): HallazgoDeCierre[] {
    const { especiales, mayor, etiquetas } = datos;
    return REGLAS_DE_SALDO.flatMap(({ codigo, clave, motivo }) => {
      const id = especiales[clave];
      return hallazgoDeSaldoPendiente({
        codigo,
        cuenta: id === null ? '' : (etiquetas.get(id) ?? id),
        saldoCentavos: id === null ? 0 : (mayor.get(id) ?? 0),
        motivo,
      });
    });
  }
  private async cuentasEspeciales(): Promise<Especiales> {
    const { enlaces } = this.dependencias;
    const de = (rol: RolDeCuenta) => enlaces.cuentaDe(rol, null);
    return {
      puente: await de('puente_de_apertura'),
      porRegularizar: await de('apertura_por_regularizar'),
      ajustes: await de('ajustes_de_ejercicios_anteriores'),
      ivaPorRectificar: await de('iva_por_rectificar'),
      retenciones: await de('retenciones_de_apertura'),
    };
  }
}
