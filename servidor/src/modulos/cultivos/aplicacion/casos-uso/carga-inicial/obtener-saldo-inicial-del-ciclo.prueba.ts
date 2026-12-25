import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { cicloPorDividir, operadorDeDivisiones } from '../../../pruebas/armar-divisiones.soporte.js';
import { AuxiliarConFilas } from '../../../pruebas/auxiliar-con-filas.js';
import { CiclosEnMemoria } from '../../../pruebas/dobles-de-labores.js';
import { ReferenciasDeSaldoEnMemoria } from '../../../pruebas/dobles-de-saldo-inicial.js';
import { SinPermisoDeCostos, SinPermisoParaCargarSaldoInicial } from '../../errores-de-costos.js';
import { CargarSaldoInicialDelCiclo, type DependenciasDeSaldoInicial } from './cargar-saldo-inicial-del-ciclo.js';
import { ObtenerSaldoInicialDelCiclo } from './obtener-saldo-inicial-del-ciclo.js';

const RUBRO = '00000000-0000-4000-8000-0000000000a1';

let permisos: Set<string>;
let carga: { fechaDeInicio: string | null; cerrada: boolean };
let ciclo: Ciclo;
let referencias: ReferenciasDeSaldoEnMemoria;
let dependencias: DependenciasDeSaldoInicial;

const leer = () =>
  new ObtenerSaldoInicialDelCiclo(dependencias).ejecutar(operadorDeDivisiones, { cicloId: ciclo.id.valor });
const cargar = () =>
  new CargarSaldoInicialDelCiclo(dependencias).ejecutar(operadorDeDivisiones, {
    cicloId: ciclo.id.valor,
    solicitud: { fechaDeCorte: '2026-12-31', renglones: [{ rubroId: RUBRO, monto: '10.00' }] },
  });

beforeEach(() => {
  permisos = new Set(['cultivos.costos.ver', 'cultivos.ciclos.cargar-saldo-inicial']);
  carga = { fechaDeInicio: '2027-01-01', cerrada: false };
  ciclo = cicloPorDividir();
  referencias = new ReferenciasDeSaldoEnMemoria();
  dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria: new AuditoriaEnMemoria(),
    ciclos: new CiclosEnMemoria([ciclo]),
    auxiliar: new AuxiliarConFilas(),
    referencias,
    cargaInicial: { obtener: async () => carga },
    permisos: { tiene: async (_operador, permiso) => permisos.has(permiso) },
  };
});

describe('ObtenerSaldoInicialDelCiclo', () => {
  it('sin saldo propone el corte y no hay impedimento', async () => {
    await expect(leer()).resolves.toEqual({
      ...{ cicloId: ciclo.id.valor, fechaDeInicio: '2027-01-01', corteEsperado: '2026-12-31' },
      ...{ saldo: null, comprasAnteriores: [], impedimento: null },
      resumenDeCompras: { ciclo: { cantidad: 0, total: '0.00' }, bolsa: { cantidad: 0, total: '0.00' } },
    });
  });

  it('con saldo lo da con el nombre del rubro', async () => {
    await cargar();

    await expect(leer()).resolves.toMatchObject({
      saldo: { fechaDeCorte: '2026-12-31', total: '10.00', renglones: [{ rubroNombre: 'Rubro a1', monto: '10.00' }] },
    });
  });

  it('el impedimento es el mismo error de la acción, sin lanzarlo', async () => {
    const codigo = async () => (await leer()).impedimento?.codigo;
    referencias.enDivision = true;
    expect(await codigo()).toBe('saldo_inicial_con_costo_salido');
    carga = { fechaDeInicio: '2027-01-01', cerrada: true };
    expect(await codigo()).toBe('saldo_inicial_con_carga_cerrada');
    carga = { fechaDeInicio: null, cerrada: false };
    expect(await codigo()).toBe('saldo_inicial_sin_fecha_de_inicio');
    expect((await leer()).corteEsperado).toBeNull();
  });

  it('con la carga cerrada y saldo cargado dice que no se corrige', async () => {
    await cargar();
    carga.cerrada = true;

    await expect(leer()).resolves.toMatchObject({ impedimento: { codigo: 'correccion_con_carga_cerrada' } });
  });

  it('con la carga cerrada solo dice cuántas compras anteriores hay y cuánto suman, sin su detalle', async () => {
    const compra = { asignacionId: 'a1', anio: 2026, numero: 1, fechaDelOrigen: '2026-12-20', fecha: '2027-01-01' };
    const rubro = { rubroId: RUBRO, rubroNombre: 'Fletes' };
    referencias.compras = [
      { ...compra, ...rubro, destino: 'ciclo', monto: '800.10' },
      { ...compra, ...rubro, destino: 'ciclo', monto: '0.20' },
      { ...compra, ...rubro, destino: 'bolsa', monto: '300.00' },
    ];
    const resumenDeCompras = { ciclo: { cantidad: 2, total: '800.30' }, bolsa: { cantidad: 1, total: '300.00' } };

    await expect(leer()).resolves.toMatchObject({ comprasAnteriores: referencias.compras, resumenDeCompras });

    carga.cerrada = true;
    await expect(leer()).resolves.toMatchObject({ comprasAnteriores: [], resumenDeCompras });
  });

  it('pide los dos permisos', async () => {
    permisos.delete('cultivos.ciclos.cargar-saldo-inicial');
    await expect(leer()).rejects.toThrow(SinPermisoParaCargarSaldoInicial);
    permisos.clear();
    await expect(leer()).rejects.toThrow(SinPermisoDeCostos);
  });
});
