import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  SaldoInicialConCargaCerrada,
  SaldoInicialDelRubroRepetido,
  SaldoInicialInvalido,
  SaldoInicialSinFechaDeInicio,
} from '../../../dominio/errores-de-saldo-inicial.js';
import { cicloPorDividir, operadorDeDivisiones } from '../../../pruebas/armar-divisiones.soporte.js';
import { AuxiliarConFilas } from '../../../pruebas/auxiliar-con-filas.js';
import { CiclosEnMemoria } from '../../../pruebas/dobles-de-labores.js';
import { ReferenciasDeSaldoEnMemoria } from '../../../pruebas/dobles-de-saldo-inicial.js';
import { SaldoInicialConCostoSalido } from '../../../dominio/costo-salido-del-ciclo.js';
import { SinPermisoDeCostos, SinPermisoParaCargarSaldoInicial } from '../../errores-de-costos.js';
import { CargarSaldoInicialDelCiclo, type DependenciasDeSaldoInicial } from './cargar-saldo-inicial-del-ciclo.js';

const operador = operadorDeDivisiones;
const SIEMBRA = '00000000-0000-4000-8000-0000000000a1';
const ABONO = '00000000-0000-4000-8000-0000000000a2';

interface Armado {
  caso: CargarSaldoInicialDelCiclo;
  ciclo: Ciclo;
  auxiliar: AuxiliarConFilas;
  auditoria: AuditoriaEnMemoria;
  guardados: number;
}

let permisos: Set<string>;
let carga: { fechaDeInicio: string | null; cerrada: boolean };
let referencias: ReferenciasDeSaldoEnMemoria;

function armar(): Armado {
  const ciclo = cicloPorDividir();
  const auxiliar = new AuxiliarConFilas();
  const auditoria = new AuditoriaEnMemoria();
  const armado = { ciclo, auxiliar, auditoria, guardados: 0 } as Armado;
  const ciclos = new CiclosEnMemoria([ciclo]);
  ciclos.guardar = async () => {
    armado.guardados += 1;
  };
  const dependencias: DependenciasDeSaldoInicial = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    ciclos,
    auxiliar,
    referencias,
    cargaInicial: { obtener: async () => carga },
    permisos: { tiene: async (_operador, permiso) => permisos.has(permiso) },
  };
  armado.caso = new CargarSaldoInicialDelCiclo(dependencias);
  return armado;
}

const solicitud = (
  cambios: Partial<{ fechaDeCorte: string; renglones: { rubroId: string; monto: string }[] }> = {},
) => ({
  fechaDeCorte: '2026-12-31',
  renglones: [{ rubroId: SIEMBRA, monto: '1500.50' }],
  ...cambios,
});

beforeEach(() => {
  permisos = new Set(['cultivos.costos.ver', 'cultivos.ciclos.cargar-saldo-inicial']);
  carga = { fechaDeInicio: '2027-01-01', cerrada: false };
  referencias = new ReferenciasDeSaldoEnMemoria();
});

describe('CargarSaldoInicialDelCiclo', () => {
  it('agrega una fila saldo_inicial por rubro con la fecha de corte, anota el corte y audita', async () => {
    const { caso, ciclo, auxiliar, auditoria } = armar();

    const cargado = await caso.ejecutar(operador, {
      cicloId: ciclo.id.valor,
      solicitud: solicitud({
        renglones: [
          { rubroId: SIEMBRA, monto: '1500.50' },
          { rubroId: ABONO, monto: '0.10' },
        ],
      }),
    });

    expect(cargado.total).toBe('1500.60');
    expect(
      auxiliar.filas.map(({ origen, fecha, montoCentavos, esReversa }) => [origen, fecha, montoCentavos, esReversa]),
    ).toEqual([
      ['saldo_inicial', '2026-12-31', 150_050, false],
      ['saldo_inicial', '2026-12-31', 10, false],
    ]);
    expect(ciclo.instantanea().saldoInicialEn).toBe('2026-12-31');
    expect(auditoria.acciones()).toEqual(['cultivos.ciclos:crear']);
  });

  it('pide costos.ver y el permiso de cargar saldos', async () => {
    const { caso, ciclo } = armar();
    const pedido = { cicloId: ciclo.id.valor, solicitud: solicitud() };

    permisos.delete('cultivos.ciclos.cargar-saldo-inicial');
    await expect(caso.ejecutar(operador, pedido)).rejects.toThrow(SinPermisoParaCargarSaldoInicial);
    permisos.clear();
    await expect(caso.ejecutar(operador, pedido)).rejects.toThrow(SinPermisoDeCostos);
  });

  it('sin fecha de inicio o con la carga cerrada no carga nada', async () => {
    const { caso, ciclo, auxiliar } = armar();
    const pedido = { cicloId: ciclo.id.valor, solicitud: solicitud() };

    carga = { fechaDeInicio: null, cerrada: false };
    await expect(caso.ejecutar(operador, pedido)).rejects.toThrow(SaldoInicialSinFechaDeInicio);
    carga = { fechaDeInicio: '2027-01-01', cerrada: true };
    await expect(caso.ejecutar(operador, pedido)).rejects.toThrow(SaldoInicialConCargaCerrada);
    expect(auxiliar.filas).toEqual([]);
  });

  it('el corte debe ser anterior a la fecha de inicio', async () => {
    const { caso, ciclo } = armar();

    await expect(
      caso.ejecutar(operador, { cicloId: ciclo.id.valor, solicitud: solicitud({ fechaDeCorte: '2027-01-01' }) }),
    ).rejects.toThrow(SaldoInicialInvalido);
  });

  it('rechaza un rubro inexistente o inactivo sin dejar filas', async () => {
    const { caso, ciclo, auxiliar } = armar();
    referencias.rubrosActivos = false;

    await expect(caso.ejecutar(operador, { cicloId: ciclo.id.valor, solicitud: solicitud() })).rejects.toThrow(
      RecursoNoEncontrado,
    );
    expect(auxiliar.filas).toEqual([]);
  });

  const movimiento = (cicloId: string, origen: 'jornales' | 'cosecha', montoCentavos: number) => ({
    ...{ empresaId: 'e', cicloId, localidadId: 'l', fecha: '2027-01-05', rubroId: origen === 'cosecha' ? null : ABONO },
    ...{ origen, origenId: 'o', montoCentavos, esReversa: origen === 'cosecha' && montoCentavos < 0, parcelaId: null },
  });

  it('con cargos del ciclo admite el saldo, y con un costo ya salido no', async () => {
    const { caso, ciclo, auxiliar, auditoria } = armar();
    const pedido = { cicloId: ciclo.id.valor, solicitud: solicitud() };
    await auxiliar.agregar(movimiento(ciclo.id.valor, 'jornales', 100));
    await auxiliar.agregar(movimiento(ciclo.id.valor, 'cosecha', -50));

    await expect(caso.ejecutar(operador, pedido)).rejects.toThrow(SaldoInicialConCostoSalido);
    expect(auxiliar.filas).toHaveLength(2);
    expect(auditoria.entradas).toEqual([]);

    await auxiliar.agregar(movimiento(ciclo.id.valor, 'cosecha', 50));
    await expect(caso.ejecutar(operador, pedido)).resolves.toMatchObject({ total: '1500.50', avisos: [] });
  });

  it('en una división vigente no admite saldo', async () => {
    const { caso, ciclo, auxiliar } = armar();
    referencias.enDivision = true;

    await expect(caso.ejecutar(operador, { cicloId: ciclo.id.valor, solicitud: solicitud() })).rejects.toThrow(
      SaldoInicialConCostoSalido,
    );
    expect(auxiliar.filas).toEqual([]);
  });

  it('la respuesta lista las compras anteriores y avisa de lo que hay que revisar', async () => {
    const { caso, ciclo, auditoria } = armar();
    referencias.cosechasEnCero = 1;
    referencias.compras = [
      {
        ...{ asignacionId: 'a', anio: 2027, numero: 1, destino: 'ciclo', fechaDelOrigen: '2026-12-20' },
        ...{ fecha: '2027-01-01', rubroId: ABONO, rubroNombre: 'Fletes', monto: '800.00' },
      },
    ];

    const cargado = await caso.ejecutar(operador, { cicloId: ciclo.id.valor, solicitud: solicitud() });

    expect(cargado.comprasAnteriores).toHaveLength(1);
    expect(cargado.avisos.map(({ codigo }) => codigo)).toEqual([
      'compras_anteriores_en_ciclo_con_saldo',
      'cosechas_sin_costo',
    ]);
    expect(JSON.stringify(auditoria.entradas[0])).not.toContain('comprasAnteriores');
  });

  it('un rubro ya cargado no se repite, pero otro rubro con la misma fecha sí se suma', async () => {
    const { caso, ciclo, auxiliar } = armar();
    const pedido = (rubroId: string) => ({
      cicloId: ciclo.id.valor,
      solicitud: solicitud({ renglones: [{ rubroId, monto: '10.00' }] }),
    });
    await caso.ejecutar(operador, pedido(SIEMBRA));

    await expect(caso.ejecutar(operador, pedido(SIEMBRA))).rejects.toThrow(SaldoInicialDelRubroRepetido);
    await caso.ejecutar(operador, pedido(ABONO));

    expect(auxiliar.filas).toHaveLength(2);
  });
});
