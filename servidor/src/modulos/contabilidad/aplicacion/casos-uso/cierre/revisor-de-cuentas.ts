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
import { hallazgoDeReversas, hallazgosDePendientes } from './hallazgos-del-mes.js';
import type { CuentaSinEnlace } from '../../puertos/puertos-de-cierre.js';
import type { DependenciasDeCierre } from './dependencias-de-cierre.js';
import {
  hallazgosDeCuentasEspeciales,
  hallazgosDeCuentasSinEnlace,
  rolesConSaldo,
  type Especiales,
} from './hallazgos-de-cuentas-especiales.js';
import { RevisorDePuentes } from './revisor-de-puentes.js';
import { RevisorDelEjercicio } from './revisor-del-ejercicio.js';

const unicos = (ids: Array<string | null>): string[] => [...new Set(ids.filter((id): id is string => id !== null))];

const delAjuste = (especiales: Especiales): string[] => unicos([especiales.ajustes, especiales.ivaPorRectificar]);

/** Las cuentas cuyo mayor se lee: las de los auxiliares, las especiales y las de los roles que un módulo dejó de registrar. */
const idsDeLasCuentas = (datos: {
  saldos: readonly SaldoDeAuxiliarEnlazado[];
  especiales: Especiales;
  porRevertir: ReadonlyMap<RolDeCuenta, string>;
  viejas: readonly CuentaSinEnlace[];
}): string[] =>
  unicos([
    ...datos.saldos.map(({ cuentaId }) => cuentaId),
    ...Object.values(datos.especiales),
    ...datos.porRevertir.values(),
    ...datos.viejas.map(({ cuentaId }) => cuentaId),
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
    const porRevertir = await this.cuentasPorRevertir(respuestas);
    const { mayor, ...libro } = await this.libroDeCuentas(clave, { saldos, porRevertir });
    const { especiales, viejas, etiquetas, deBalance } = libro;
    const puentes = await this.puentes.revisar(operador, { clave, saldos, viejas });
    const cuentas = { especiales, viejas, mayor, etiquetas };
    return [
      ...(await this.deLaCuadratura({ clave, saldos, mayor, etiquetas })),
      ...hallazgosDeCuentasEspeciales({ ...cuentas, comprasPagadas: await this.anotaComprasPagadas(operador) }),
      ...hallazgoDeReversas(await consultas.reversasEnCuentas(clave, delAjuste(especiales))),
      ...(await this.delEjercicio.revisar(operador, { clave, saldos })),
      ...puentes.hallazgos,
      ...hallazgosDePendientes(
        respuestas.map(({ saldos: s }) => ({ nombre: s.nombreDelModulo, pendientes: s.pendientes })),
      ),
      ...hallazgosDeSaldosPorRevertir(respuestas, rolesConSaldo({ ...cuentas, porRevertir })),
      ...hallazgosDeCuentasSinEnlace({ ...cuentas, deBalance, yaDichas: puentes.cuentas }),
    ];
  }

  /** Con el Libro de compras apagado no se nombra. */
  private async anotaComprasPagadas(operador: Operador): Promise<boolean> {
    const { modulosActivos, politicas } = this.dependencias;
    if (!(await modulosActivos.de(operador)).has('libro-de-compras')) return false;
    return politicas.comprasPagadas(operador);
  }

  /** Las cuentas que hay que mirar en el mayor: las enlazadas y las que quedaron sin enlace, con sus saldos. */
  private async libroDeCuentas(
    clave: ClaveDePeriodo,
    datos: { saldos: readonly SaldoDeAuxiliarEnlazado[]; porRevertir: ReadonlyMap<RolDeCuenta, string> },
  ) {
    const especiales = await this.cuentasEspeciales();
    const viejas = await this.dependencias.consultas.cuentasSinEnlaceConRol(clave);
    const ids = idsDeLasCuentas({ ...datos, especiales, viejas });
    const mayor = await this.dependencias.consultas.mayorAlCierre(clave, ids);
    return { especiales, viejas, mayor, ...(await this.datosDe(ids)) };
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

  /** El código y el nombre de cada cuenta (para que los mensajes digan de cuál hablan) y cuáles son de balance. */
  private async datosDe(ids: readonly string[]) {
    const cuentas = await this.dependencias.cuentas.buscarVarias(ids);
    return {
      etiquetas: new Map(cuentas.map((c) => [c.id.valor, `${c.codigo} ${c.instantanea().nombre}`])),
      deBalance: new Set(cuentas.filter(({ tipo }) => tipo === 'balance').map((c) => c.id.valor)),
    };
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

  private async cuentasEspeciales(): Promise<Especiales> {
    const { enlaces } = this.dependencias;
    const de = (rol: RolDeCuenta) => enlaces.cuentaDe(rol, null);
    return {
      puente: await de('puente_de_apertura'),
      porRegularizar: await de('apertura_por_regularizar'),
      ajustes: await de('ajustes_de_ejercicios_anteriores'),
      ivaPorRectificar: await de('iva_por_rectificar'),
      retenciones: await de('retenciones_de_apertura'),
      salidasPorClasificar: await de('salidas_por_clasificar'),
    };
  }
}
