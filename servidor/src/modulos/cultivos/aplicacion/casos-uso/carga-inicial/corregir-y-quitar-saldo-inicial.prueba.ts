import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  CicloSinSaldoInicial,
  CorreccionConCargaCerrada,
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
import { CorregirSaldoInicialDelCiclo } from './corregir-saldo-inicial-del-ciclo.js';
import { QuitarSaldoInicialDelCiclo } from './quitar-saldo-inicial-del-ciclo.js';

const operador = operadorDeDivisiones;
const SIEMBRA = '00000000-0000-4000-8000-0000000000a1';
const ABONO = '00000000-0000-4000-8000-0000000000a2';

let permisos: Set<string>;
let carga: { fechaDeInicio: string | null; cerrada: boolean };
let ciclo: Ciclo;
let auxiliar: AuxiliarConFilas;
let auditoria: AuditoriaEnMemoria;
let referencias: ReferenciasDeSaldoEnMemoria;
let dependencias: DependenciasDeSaldoInicial;

const solicitud = (renglones = [{ rubroId: SIEMBRA, monto: '1500.50' }]) => ({ fechaDeCorte: '2026-12-31', renglones });
const resumenDeFilas = () =>
  auxiliar.filas.map(({ fecha, rubroId, montoCentavos, esReversa }) => [fecha, rubroId, montoCentavos, esReversa]);

beforeEach(async () => {
  permisos = new Set(['cultivos.costos.ver', 'cultivos.ciclos.cargar-saldo-inicial']);
  carga = { fechaDeInicio: '2027-01-01', cerrada: false };
  ciclo = cicloPorDividir();
  auxiliar = new AuxiliarConFilas();
  auditoria = new AuditoriaEnMemoria();
  referencias = new ReferenciasDeSaldoEnMemoria();
  dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    ciclos: new CiclosEnMemoria([ciclo]),
    auxiliar,
    referencias,
    cargaInicial: { obtener: async () => carga },
    permisos: { tiene: async (_operador, permiso) => permisos.has(permiso) },
  };
  await new CargarSaldoInicialDelCiclo(dependencias).ejecutar(operador, {
    cicloId: ciclo.id.valor,
    solicitud: solicitud(),
  });
  auditoria.entradas.length = 0;
});

describe('el saldo y lo marcado «ya está contado»', () => {
  const corregirA = (monto: string) =>
    new CorregirSaldoInicialDelCiclo(dependencias).ejecutar(operador, {
      cicloId: ciclo.id.valor,
      solicitud: { ...solicitud([{ rubroId: SIEMBRA, monto }]), motivo: 'Revisado' },
    });

  it('deja bajar hasta lo marcado, no por debajo ni quitarlo', async () => {
    referencias.marcadoCentavos = 80_000;

    await expect(corregirA('700.00')).rejects.toMatchObject({ codigo: 'saldo_inicial_con_compras_ya_contadas' });
    await expect(
      new QuitarSaldoInicialDelCiclo(dependencias).ejecutar(operador, {
        cicloId: ciclo.id.valor,
        solicitud: { motivo: 'Era de otro' },
      }),
    ).rejects.toThrow('por Q800.00');
    await expect(corregirA('900.00')).resolves.toBeDefined();
  });

  it('subirlo no mira las marcas', async () => {
    referencias.marcadoCentavos = 999_999_900;

    await expect(corregirA('1600.00')).resolves.toBeDefined();
  });
});

describe('CorregirSaldoInicialDelCiclo', () => {
  const corregir = (
    cambios: Partial<{ fechaDeCorte: string; motivo: string }> = {},
    renglones = [{ rubroId: ABONO, monto: '150.05' }],
  ) =>
    new CorregirSaldoInicialDelCiclo(dependencias).ejecutar(operador, {
      cicloId: ciclo.id.valor,
      solicitud: { ...solicitud(renglones), motivo: 'Un cero de más', ...cambios },
    });

  it('pone la fila contraria del renglón vigente y agrega el nuevo, con auditoría corregir', async () => {
    const corregido = await corregir({ fechaDeCorte: '2026-12-30' });

    expect(resumenDeFilas()).toEqual([
      ['2026-12-31', SIEMBRA, 150_050, false],
      ['2026-12-31', SIEMBRA, -150_050, true],
      ['2026-12-30', ABONO, 15_005, false],
    ]);
    expect(corregido.anterior.total).toBe('1500.50');
    expect(corregido.nuevo.total).toBe('150.05');
    expect(ciclo.instantanea().saldoInicialEn).toBe('2026-12-30');
    expect(auditoria.acciones()).toEqual(['cultivos.ciclos:corregir']);
  });

  it('corregir dos veces solo contraría lo vigente', async () => {
    await corregir();
    await corregir({}, [{ rubroId: SIEMBRA, monto: '10.00' }]);

    const contrarias = auxiliar.filas.filter((fila) => fila.esReversa);
    expect(contrarias.map((fila) => fila.montoCentavos)).toEqual([-150_050, -15_005]);
  });

  it('exige motivo, los dos permisos y la carga abierta', async () => {
    await expect(corregir({ motivo: '  ' })).rejects.toThrow(SaldoInicialInvalido);
    carga = { fechaDeInicio: '2027-01-01', cerrada: true };
    await expect(corregir()).rejects.toThrow(CorreccionConCargaCerrada);
    carga = { fechaDeInicio: null, cerrada: false };
    await expect(corregir()).rejects.toThrow(SaldoInicialSinFechaDeInicio);
    permisos.delete('cultivos.ciclos.cargar-saldo-inicial');
    await expect(corregir()).rejects.toThrow(SinPermisoParaCargarSaldoInicial);
    permisos.clear();
    await expect(corregir()).rejects.toThrow(SinPermisoDeCostos);
    expect(auxiliar.filas).toHaveLength(1);
  });

  it('con costo ya salido no corrige', async () => {
    await auxiliar.agregar({
      ...{ empresaId: 'e', cicloId: ciclo.id.valor, localidadId: 'l', fecha: '2027-01-05', rubroId: null },
      ...{ origen: 'perdida', origenId: 'o', montoCentavos: -100, esReversa: true, parcelaId: null },
    });

    await expect(corregir()).rejects.toThrow(SaldoInicialConCostoSalido);
    expect(auxiliar.filas).toHaveLength(2);
  });
});

describe('QuitarSaldoInicialDelCiclo', () => {
  const quitar = (motivo = 'Era de otro ciclo') =>
    new QuitarSaldoInicialDelCiclo(dependencias).ejecutar(operador, {
      cicloId: ciclo.id.valor,
      solicitud: { motivo },
    });

  it('contraría todo el saldo, deja el ciclo sin corte y audita anular', async () => {
    const quitado = await quitar();

    expect(resumenDeFilas()).toEqual([
      ['2026-12-31', SIEMBRA, 150_050, false],
      ['2026-12-31', SIEMBRA, -150_050, true],
    ]);
    expect(quitado.total).toBe('1500.50');
    expect(ciclo.instantanea()).toMatchObject({ saldoInicialEn: null, estado: 'en_curso' });
    expect(auditoria.acciones()).toEqual(['cultivos.ciclos:anular']);
  });

  it('con registros propios sigue «en curso», y en una división no quita', async () => {
    referencias.enDivision = true;
    await expect(quitar()).rejects.toThrow(SaldoInicialConCostoSalido);
    referencias.enDivision = false;
    referencias.registrosPropios = true;

    await quitar();

    expect(ciclo.instantanea()).toMatchObject({ saldoInicialEn: null, estado: 'en_curso' });
  });

  it('después de quitarlo ya no hay saldo que quitar y se puede cargar de nuevo', async () => {
    await quitar();

    await expect(quitar()).rejects.toThrow(CicloSinSaldoInicial);
    await new CargarSaldoInicialDelCiclo(dependencias).ejecutar(operador, {
      cicloId: ciclo.id.valor,
      solicitud: solicitud(),
    });
    expect(auxiliar.filas.filter((fila) => !fila.esReversa)).toHaveLength(2);
  });

  it('con la carga cerrada, sin motivo o sin permisos no hace nada', async () => {
    await expect(quitar('')).rejects.toThrow(SaldoInicialInvalido);
    carga = { fechaDeInicio: '2027-01-01', cerrada: true };
    await expect(quitar()).rejects.toThrow(CorreccionConCargaCerrada);
    carga.cerrada = false;
    permisos.delete('cultivos.costos.ver');
    await expect(quitar()).rejects.toThrow(SinPermisoDeCostos);
    expect(auxiliar.filas).toHaveLength(1);
  });
});
