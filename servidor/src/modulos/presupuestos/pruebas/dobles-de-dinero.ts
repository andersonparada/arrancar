/** Dobles en memoria de «Dinero por mes» para probar sus casos de uso. */
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { AporteDeDinero } from '../../core/contratos/presupuestos-dinero.contratos.js';
import { LectorDeDatosDelDinero, type DependenciasDeLectura } from '../aplicacion/casos-uso/dinero/leer-datos.js';
import type {
  ImpuestoAnotado,
  LlaveDeImpuesto,
  RepositorioDeDinero,
  SeguimientoNuevo,
} from '../aplicacion/puertos/repositorio-de-dinero.js';
import type { RenglonPrevisto, RubroDelDinero } from '../dominio/dinero/previsto.js';
import type { Seguimiento } from '../dominio/dinero/seguimiento.js';
import { ModulosDeLaCuentaDePrueba } from './dobles-de-origenes.js';
import { q, TASAS } from './dinero.js';

export class DineroEnMemoria implements RepositorioDeDinero {
  readonly marcas: Array<SeguimientoNuevo & Seguimiento & { vigente: boolean }> = [];
  impuestos: ImpuestoAnotado[] = [];

  tomarTurno = async () => {};

  async yaAnotado(clave: string) {
    return this.marcas.some((marca) => marca.claveDeIdempotencia === clave);
  }

  async agregarSeguimiento(nuevo: SeguimientoNuevo) {
    const id = `marca-${this.marcas.length + 1}`;
    const registradoEn = `2027-05-10T12:00:00.${String(this.marcas.length).padStart(6, '0')}Z`;
    this.marcas.push({ ...nuevo, id, registradoEn, vigente: true });
    return id;
  }

  async seguimientoVigente(id: string) {
    const marca = this.marcas.find((m) => m.id === id && m.vigente);
    if (!marca) return null;
    const { vigente: _, claveDeIdempotencia: __, registradoEn: ___, ...registrada } = marca;
    return registrada;
  }

  async deshacerSeguimiento(id: string) {
    this.marcas.find((marca) => marca.id === id)!.vigente = false;
  }

  vigentes(): Seguimiento[] {
    return this.marcas.filter((marca) => marca.vigente);
  }

  async impuestoAnotado({ mes, clase }: LlaveDeImpuesto) {
    return this.impuestos.find((i) => i.mes === mes && i.clase === clase) ?? null;
  }

  async anotarImpuesto(llave: LlaveDeImpuesto, datos: { centavos: number; motivo: string | null }) {
    const antes = await this.impuestoAnotado(llave);
    const id = antes?.id ?? `impuesto-${this.impuestos.length + 1}`;
    this.impuestos = [...this.impuestos.filter((i) => i.id !== id), { id, ...llave, ...datos }];
    return id;
  }

  async quitarImpuesto(id: string) {
    this.impuestos = this.impuestos.filter((i) => i.id !== id);
  }
}

export interface EmpresaDePrueba {
  rubros: RubroDelDinero[];
  renglones: RenglonPrevisto[];
  aportes: AporteDeDinero[];
  modulos: string[];
}

function dependenciasDe(empresa: EmpresaDePrueba, repositorio: DineroEnMemoria, consultas: { desde: string }[]) {
  const dependencias: DependenciasDeLectura = {
    reloj: new RelojFijo('2027-05-10'),
    modulosActivos: { activosPara: () => new ModulosDeLaCuentaDePrueba(empresa.modulos).activosPara() },
    plan: {
      rubros: async () => empresa.rubros,
      renglones: async (antesDe) => empresa.renglones.filter(({ mes }) => mes < antesDe),
      seguimientos: async () => repositorio.vigentes(),
      ajustes: async () => repositorio.impuestos,
    },
    compras: SIN_COMPRAS,
    contabilidad: SIN_ENLACES,
    vecinos: {
      aportes: async (_, consulta) => {
        consultas.push(consulta);
        return empresa.aportes;
      },
      regimenEn: async () => ({ iva: 'general', isr: null }),
    },
    configuracion: CONFIGURACION,
    pedido: { leer: async () => null },
  };
  return dependencias;
}

const SIN_ENLACES: DependenciasDeLectura['contabilidad'] = {
  enlaces: async () => ({
    cuentaDeConceptoBancario: new Map(),
    cuentaDeConceptoDeGasto: new Map(),
    cuentasDeIngreso: new Set(),
  }),
};

const CONFIGURACION: DependenciasDeLectura['configuracion'] = {
  parametros: async () => ({ restoQueSeIgnora: q(100), calcularImpuestos: true }),
  tasas: async () => TASAS,
};

const SIN_COMPRAS: DependenciasDeLectura['compras'] = {
  hechos: async () => [],
  creditoPorMes: async () => new Map(),
  retencionesPorEnterar: async () => [],
  declarado: async () => ({ remanenteCentavos: 0, primerMesSinDeclarar: null }),
};

/** Una empresa general al 10 de mayo de 2027, con lo que la prueba ponga en `empresa`. */
export function escenarioDeDinero() {
  const empresa: EmpresaDePrueba = { rubros: [], renglones: [], aportes: [], modulos: ['libro-de-compras'] };
  const repositorio = new DineroEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const consultas: { desde: string }[] = [];
  const lector = new LectorDeDatosDelDinero(dependenciasDe(empresa, repositorio, consultas));
  const marcas = { unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(), auditoria, repositorio, lector };
  return { empresa, repositorio, auditoria, consultas, lector, marcas };
}
