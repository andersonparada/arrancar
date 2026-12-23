import { beforeEach, describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { CostoAnterior } from '../../../dominio/costos-antes-del-inicio.js';
import { FechaDeInicioContableFija } from '../../../pruebas/dobles-de-aviso-de-inicio.soporte.js';
import type { ConsultasDeCargaInicial } from '../../puertos/carga-inicial.js';
import { ValidarFechaDeInicioEnCultivos } from './validar-fecha-de-inicio.js';

const operador = { empresaId: 'e', usuarioId: 'u' } as Operador;
let costos: CostoAnterior[];
let cortes: number;

const validar = (inicioContable: string | null) =>
  new ValidarFechaDeInicioEnCultivos({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    consultas: {
      ciclosConCorteDesde: async () => cortes,
      costosAntesDe: async () => costos,
    } as unknown as ConsultasDeCargaInicial,
    fechaDeInicioContable: new FechaDeInicioContableFija(inicioContable),
  }).ejecutar(operador, { empresaId: 'e', fechaDeInicio: '2027-02-01' });

beforeEach(() => {
  cortes = 0;
  costos = [{ tipo: 'labor', cantidad: 1, primera: '2027-01-01' }];
});

describe('ValidarFechaDeInicioEnCultivos', () => {
  it('sin costos antes ni cortes, acepta', async () => {
    costos = [];

    await expect(validar(null)).resolves.toBeUndefined();
  });

  it('primero rechaza los cortes y después los costos', async () => {
    cortes = 1;
    await expect(validar(null)).rejects.toMatchObject({ codigo: 'fecha_de_inicio_con_saldos_de_cultivos' });
    cortes = 0;
    await expect(validar(null)).rejects.toMatchObject({
      codigo: 'fecha_de_inicio_con_costos_de_cultivos',
      message: expect.not.stringContaining('contador'),
    });
  });

  it('con la contabilidad empezada antes de la fecha nueva, lo dice antes de pedir anular', async () => {
    await expect(validar('2027-01-01')).rejects.toThrow(
      /La contabilidad ya empezó el 01\/01\/2027: antes de anular algo, hable con su contador\. Si de verdad/,
    );
    await expect(validar('2027-02-01')).rejects.toMatchObject({ message: expect.not.stringContaining('contador') });
  });
});
