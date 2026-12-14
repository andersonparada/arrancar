import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  BolsaSinSaldo,
  RepartoDeMesFuturo,
  RepartoInvalido,
  RepartoRepetido,
  RepartoYaAnulado,
} from '../../../dominio/errores-de-repartos.js';
import {
  LOCALIDAD_DE_REPARTOS,
  RUBRO_DE_REPARTOS,
  armarRepartos,
  cicloEnCurso,
  operadorDeRepartos as operador,
} from '../../../pruebas/armar-repartos.soporte.js';
import { CiclosEnMemoria } from '../../../pruebas/dobles-de-labores.js';
import type { SolicitudDeReparto, VistaDeRepartos } from '../../dto/reparto.dto.js';
import { SinPermisoDeCostos } from '../../errores-de-costos.js';
import { AnularReparto } from './anular-reparto.js';
import { RegistrarReparto } from './registrar-reparto.js';

const TODO: VistaDeRepartos = { verCostos: true };

let a: ReturnType<typeof armarRepartos>;

beforeEach(() => {
  a = armarRepartos();
});

const solicitud = (cambios: Partial<SolicitudDeReparto> = {}): SolicitudDeReparto => ({
  localidadId: LOCALIDAD_DE_REPARTOS,
  mes: '2026-04-01',
  rubroId: RUBRO_DE_REPARTOS,
  monto: null,
  deCierre: false,
  lineas: null,
  ...cambios,
});

const registrar = (cambios: Partial<SolicitudDeReparto> = {}, vista = TODO) =>
  new RegistrarReparto(a.dependencias).ejecutar(operador, { solicitud: solicitud(cambios), vista });

describe('RegistrarReparto', () => {
  it('reparte por superficie útil: el ciclo recibe lo sembrado y el resto va a gasto', async () => {
    const reparto = await registrar();

    expect(reparto).toMatchObject({ monto: '1000.00', montoNoAbsorbido: '500.00', base: 'superficie_util_por_dias' });
    expect(reparto.lineas).toEqual([expect.objectContaining({ monto: '500.00' })]);
    expect(a.auxiliar.filas).toEqual([
      expect.objectContaining({ origen: 'reparto', montoCentavos: 50_000, esReversa: false, fecha: '2026-04-30' }),
    ]);
    expect(a.publicador.nombres()).toEqual(['cultivos.reparto_registrado']);
    expect(a.bolsa.bloqueadas).toEqual([LOCALIDAD_DE_REPARTOS]);
    expect(a.auditoria.entradas).toEqual([]);
  });

  it('con solo sembrado se lleva todo a los ciclos y avisa de la NIIF', async () => {
    a.configuracion.base_ = 'solo_sembrado';

    const reparto = await registrar();

    expect(reparto.montoNoAbsorbido).toBe('0.00');
    expect(reparto.lineas[0]?.monto).toBe('1000.00');
    expect(reparto.avisos.map((aviso) => aviso.codigo)).toContain('base_fuera_de_niif');
  });

  it('puede repartir solo una parte del saldo', async () => {
    const reparto = await registrar({ monto: '400.00' });

    expect(reparto.monto).toBe('400.00');
    expect(reparto.lineas[0]?.monto).toBe('200.00');
  });

  it('corregir las líneas a mano deja la propuesta y lo confirmado en la auditoría', async () => {
    const reparto = await registrar({ lineas: [{ cicloId: a.ciclo.id.valor, monto: '900.00' }] });

    expect(reparto).toMatchObject({ base: 'manual', montoNoAbsorbido: '100.00' });
    expect(reparto.avisos.map((aviso) => aviso.codigo)).toContain('reparto_manual');
    expect(a.auditoria.acciones()).toEqual(['cultivos.repartos:corregir']);
    expect(a.auditoria.entradas[0]?.anterior).toMatchObject({
      propuesta: { montoNoAbsorbido: '500.00' },
      confirmado: { montoNoAbsorbido: '100.00' },
    });
  });

  it('las líneas escritas no pueden pasar del monto', async () => {
    await expect(registrar({ lineas: [{ cicloId: a.ciclo.id.valor, monto: '1000.01' }] })).rejects.toBeInstanceOf(
      RepartoInvalido,
    );
  });

  it('un ciclo de otra localidad no entra a las líneas escritas', async () => {
    const otro = cicloEnCurso(crypto.randomUUID());
    a.dependencias.ciclos = new CiclosEnMemoria([otro]);

    await expect(registrar({ lineas: [{ cicloId: otro.id.valor, monto: '100.00' }] })).rejects.toBeInstanceOf(
      RepartoInvalido,
    );
  });

  it('no reparte más que el saldo ni con la bolsa vacía', async () => {
    await expect(registrar({ monto: '1000.01' })).rejects.toBeInstanceOf(BolsaSinSaldo);
    a.bolsa.saldoCentavos_ = 0;
    await expect(registrar()).rejects.toBeInstanceOf(BolsaSinSaldo);
  });

  it('no repite el mes ni reparte un mes que no ha empezado', async () => {
    await registrar();
    await expect(registrar()).rejects.toBeInstanceOf(RepartoRepetido);
    await expect(registrar({ mes: '2026-07-01' })).rejects.toBeInstanceOf(RepartoDeMesFuturo);
  });

  it('exige costos, una localidad que el operador vea y un rubro activo', async () => {
    await expect(registrar({}, { verCostos: false })).rejects.toBeInstanceOf(SinPermisoDeCostos);
    await expect(registrar({ localidadId: crypto.randomUUID() })).rejects.toBeInstanceOf(RecursoNoEncontrado);
    await expect(registrar({ rubroId: crypto.randomUUID() })).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('si el período ya cerró, el reparto queda en el primer día abierto y avisa', async () => {
    a.fechas.primerDia = '2026-06-01';

    const reparto = await registrar();

    expect(reparto.fecha).toBe('2026-06-01');
    expect(reparto.avisos.map((aviso) => aviso.codigo)).toContain('fecha_movida_a_periodo_abierto');
  });

  it('el reparto de cierre manda todo el saldo a gasto, sin tocar los ciclos', async () => {
    const reparto = await registrar({ mes: '2025-12-01', deCierre: true });

    expect(reparto).toMatchObject({ deCierre: true, monto: '1000.00', montoNoAbsorbido: '1000.00', lineas: [] });
    expect(a.auxiliar.filas).toEqual([]);
    await expect(registrar({ mes: '2025-12-01', deCierre: true })).rejects.toBeInstanceOf(RepartoRepetido);
  });
});

describe('AnularReparto', () => {
  const anular = (repartoId: string, vista = TODO) =>
    new AnularReparto(a.dependencias).ejecutar(operador, { repartoId, motivo: 'se repartió mal', vista });

  it('agrega la fila contraria, anuncia, audita y devuelve la bolsa', async () => {
    const reparto = await registrar();

    const anulado = await anular(reparto.id);

    expect(anulado).toMatchObject({ estado: 'anulado', fechaDeAnulacion: '2026-06-10' });
    expect(a.auxiliar.filas.map((fila) => [fila.montoCentavos, fila.esReversa])).toEqual([
      [50_000, false],
      [-50_000, true],
    ]);
    expect(a.publicador.nombres()).toEqual(['cultivos.reparto_registrado', 'cultivos.reparto_anulado']);
    expect(a.auditoria.acciones()).toEqual(['cultivos.repartos:anular']);
    expect(a.auditoria.entradas[0]).toMatchObject({ motivo: 'se repartió mal' });
  });

  it('no se anula dos veces, ni sin costos, ni lo que no existe', async () => {
    const reparto = await registrar();
    await expect(anular(reparto.id, { verCostos: false })).rejects.toBeInstanceOf(SinPermisoDeCostos);
    await expect(anular(crypto.randomUUID())).rejects.toBeInstanceOf(RecursoNoEncontrado);
    await anular(reparto.id);
    await expect(anular(reparto.id)).rejects.toBeInstanceOf(RepartoYaAnulado);
  });
});
