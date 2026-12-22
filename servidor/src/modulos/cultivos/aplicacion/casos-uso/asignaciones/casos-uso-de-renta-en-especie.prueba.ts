import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { FechasAbiertasFijas } from '../../../pruebas/dobles-de-asignaciones.js';
import type {
  AuditoriaEnMemoria,
  PublicadorEventosEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { AuxiliarEnMemoria } from '../../../pruebas/dobles-de-labores.js';
import {
  ARTICULO,
  CONTRATO,
  LOCALIDAD,
  PARCELA,
  TODO,
  armarEscenario,
  contratoEnEspecie,
  operador,
  solicitudDeRenta,
  type ContratosFijos,
} from '../../../pruebas/escenario-de-renta.soporte.js';
import type { SolicitudDeRentaEnEspecie } from '../../dto/asignacion.dto.js';
import { RegistrarRentaEnEspecie } from './registrar-renta-en-especie.js';
import type { DependenciasDeRentaEnEspecie } from './preparar-renta-en-especie.js';
import { SinPermisoDeCostos } from '../../errores-de-costos.js';
import { AsignacionInvalida } from '../../../dominio/errores-de-asignaciones.js';
import { RentaExcedeLoPactado, RentaYaDevengada } from '../../../dominio/errores-de-renta-en-especie.js';
import { HechoPosteriorAlOcupanteNuevo } from '../../../dominio/errores-de-reapertura.js';
import { AnularAsignacion } from './anular-asignacion.js';

let ciclo: Ciclo;
let auxiliar: AuxiliarEnMemoria;
let auditoria: AuditoriaEnMemoria;
let publicador: PublicadorEventosEnMemoria;
let contratos: ContratosFijos;
let dependencias: DependenciasDeRentaEnEspecie;

beforeEach(() => ({ ciclo, auxiliar, auditoria, publicador, contratos, dependencias } = armarEscenario()));

const registrar = (cambios: Partial<SolicitudDeRentaEnEspecie> = {}, vista = TODO) =>
  new RegistrarRentaEnEspecie(dependencias).ejecutar(operador, {
    solicitud: solicitudDeRenta(ciclo.id.valor, cambios),
    vista,
  });

describe('RegistrarRentaEnEspecie', () => {
  it('devenga el mes al valor de mercado: monto, auxiliar, evento y ciclo en curso', async () => {
    const renta = await registrar();

    expect(renta).toMatchObject({
      origen: 'renta_en_especie',
      monto: '2505.00',
      mes: '2026-05-01',
      fecha: '2026-05-31',
      cantidad: '10',
      valorUnitario: '250.50',
      contratoId: CONTRATO,
      articuloId: ARTICULO,
    });
    expect(auxiliar.filas).toEqual([
      expect.objectContaining({ origen: 'renta_en_especie', montoCentavos: 250_500, esReversa: false }),
    ]);
    expect(publicador.nombres()).toEqual(['cultivos.renta_en_especie_devengada']);
    expect(publicador.publicados[0]!.datos).toMatchObject({ arrendadorTerceroId: 'tercero-arrendador' });
    expect(ciclo.instantanea().estado).toBe('en_curso');
  });

  it('a la bolsa común no toca el auxiliar de ningún ciclo', async () => {
    const renta = await registrar({ cicloId: null, localidadId: LOCALIDAD });

    expect(renta).toMatchObject({ cicloId: null, monto: '2505.00' });
    expect(auxiliar.filas).toEqual([]);
    expect(publicador.nombres()).toEqual(['cultivos.renta_en_especie_devengada']);
  });

  it('el mes ya devengado para ese contrato y destino no se repite, pero otro mes sí', async () => {
    await registrar();

    await expect(registrar({ mes: '2026-05-31' })).rejects.toBeInstanceOf(RentaYaDevengada);
    await expect(registrar({ mes: '2026-06-01' })).resolves.toMatchObject({ mes: '2026-06-01' });
  });

  it('exige costos.ver, rubro, artículo y contrato conocidos', async () => {
    await expect(registrar({}, { ...TODO, verCostos: false })).rejects.toBeInstanceOf(SinPermisoDeCostos);
    await expect(registrar({ rubroId: crypto.randomUUID() })).rejects.toBeInstanceOf(RecursoNoEncontrado);
    await expect(registrar({ articuloId: crypto.randomUUID() })).rejects.toBeInstanceOf(RecursoNoEncontrado);
    contratos.contrato = null;
    await expect(registrar()).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('exige poder ver los contratos de Parcelas', async () => {
    const sinPermiso = { ...TODO, contratos: 'sin_permiso' as const };
    const apagado = { ...TODO, contratos: 'modulo_apagado' as const };

    await expect(registrar({}, sinPermiso)).rejects.toThrow(/Parcelas/);
    await expect(registrar({}, apagado)).rejects.toThrow(/Parcelas/);
  });

  it('no devenga renta con fecha posterior a la siembra de quien ocupa ahora la parcela del ciclo reabierto', async () => {
    ciclo.conOcupanteNuevoDesde('2026-05-15');

    await expect(registrar()).rejects.toBeInstanceOf(HechoPosteriorAlOcupanteNuevo);
    expect(auxiliar.filas).toEqual([]);
  });

  it('no devenga un mes que todavía no empieza', async () => {
    await expect(registrar({ mes: '2026-07-01' })).rejects.toBeInstanceOf(AsignacionInvalida);
  });

  it('el mismo contrato y mes no se reparte por encima de lo pactado entre ciclo y bolsa', async () => {
    contratos.contrato = { ...contratoEnEspecie(), parcelaIds: [PARCELA, crypto.randomUUID()] };
    await registrar({ cantidad: '6' });

    await expect(registrar({ cicloId: null, localidadId: LOCALIDAD, cantidad: '6' })).rejects.toBeInstanceOf(
      RentaExcedeLoPactado,
    );
    await expect(registrar({ cicloId: null, localidadId: LOCALIDAD, cantidad: '4' })).resolves.toMatchObject({
      cantidad: '4',
      avisos: [expect.objectContaining({ codigo: 'renta_mezcla_ciclo_y_bolsa' })],
    });
  });

  it('con renta anual el tope es de todo el año, no de cada mes', async () => {
    contratos.contrato = { ...contratoEnEspecie(), periodicidad: 'anual' };
    await registrar({ cantidad: '10', mes: '2026-05-01' });

    await expect(registrar({ cantidad: '1', mes: '2026-06-01' })).rejects.toBeInstanceOf(RentaExcedeLoPactado);
  });

  it('rechaza cantidades o valores mal escritos y un monto menor que un centavo', async () => {
    await expect(registrar({ cantidad: '1,5' })).rejects.toBeInstanceOf(AsignacionInvalida);
    await expect(registrar({ valorUnitario: '0.000001' })).rejects.toBeInstanceOf(AsignacionInvalida);
  });

  it('un período contable cerrado mueve la fecha al primer día abierto y lo avisa', async () => {
    (dependencias.fechas as FechasAbiertasFijas).primerDia = '2026-06-01';

    const renta = await registrar();

    expect(renta.fecha).toBe('2026-06-01');
    expect(renta.avisos).toEqual([expect.objectContaining({ codigo: 'fecha_movida_a_periodo_abierto' })]);
  });
});

describe('AnularAsignacion de una renta en especie', () => {
  it('agrega la fila contraria del origen renta_en_especie, anuncia la anulación y audita', async () => {
    const renta = await registrar();

    const anulada = await new AnularAsignacion(dependencias).ejecutar(operador, {
      asignacionId: renta.id,
      motivo: 'Mes mal valuado',
      vista: TODO,
    });

    expect(anulada.estado).toBe('anulada');
    expect(auxiliar.filas.map((f) => [f.origen, f.montoCentavos, f.esReversa])).toEqual([
      ['renta_en_especie', 250_500, false],
      ['renta_en_especie', -250_500, true],
    ]);
    expect(publicador.nombres()).toEqual(['cultivos.renta_en_especie_devengada', 'cultivos.renta_en_especie_anulada']);
    expect(auditoria.entradas).toEqual([
      expect.objectContaining({ recurso: 'cultivos.asignaciones', accion: 'anular' }),
    ]);
  });

  it('tras anular, el mes se puede devengar de nuevo', async () => {
    const renta = await registrar();
    await new AnularAsignacion(dependencias).ejecutar(operador, { asignacionId: renta.id, motivo: 'x', vista: TODO });

    await expect(registrar()).resolves.toMatchObject({ estado: 'vigente' });
  });
});
