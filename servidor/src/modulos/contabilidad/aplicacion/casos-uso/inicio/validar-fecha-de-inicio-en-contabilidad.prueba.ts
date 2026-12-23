import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { UnidadDeTrabajoEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { FechaDeInicioConContabilidadEmpezada } from '../../../dominio/errores-de-inicio.js';
import { InicioContable, type CasoDeInicio } from '../../../dominio/inicio.js';
import { IniciosEnMemoria } from '../../../pruebas/dobles-de-inicio.js';
import { ValidarFechaDeInicioEnContabilidad } from './validar-fecha-de-inicio-en-contabilidad.js';

const operador = operadorDePrueba();
let inicios: IniciosEnMemoria;

beforeEach(() => {
  inicios = new IniciosEnMemoria();
});

async function iniciada(fecha: string, caso: CasoDeInicio, conPartidas: boolean): Promise<void> {
  const datos = { fecha, caso, mascara: '9.9.99.99', plantilla: null };
  const firmas = { firmaRepresentante: null, firmaContador: null, registroDelContador: null };
  await inicios.agregar(InicioContable.crear(Identificador.desde(operador.empresaId), { ...datos, ...firmas }));
  inicios.conPartidasContabilizadas = conPartidas;
}

const cambiarA = (fechaDeInicio: string) =>
  new ValidarFechaDeInicioEnContabilidad({ unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(), inicios }).ejecutar(
    operador,
    { empresaId: operador.empresaId, fechaDeInicio },
  );

describe('cambiar la fecha de inicio de la empresa con la contabilidad iniciada', () => {
  it('sin contabilidad iniciada, acepta', async () => {
    await expect(cambiarA('2027-03-01')).resolves.toBeUndefined();
  });

  it.each([
    ['desde la carga, volviendo a su fecha', 'desde_la_carga', '2027-01-01'],
    ['posterior, con una fecha anterior al inicio contable', 'posterior', '2026-12-01'],
  ] as const)('%s acepta, también con partidas', async (_, caso, nueva) => {
    await iniciada('2027-01-01', caso, true);

    await expect(cambiarA(nueva)).resolves.toBeUndefined();
  });

  it('desde la carga y sin partidas, acepta cualquier fecha', async () => {
    await iniciada('2027-01-01', 'desde_la_carga', false);

    await expect(cambiarA('2027-02-01')).resolves.toBeUndefined();
  });

  it.each([
    [
      'desde la carga con partidas',
      { fecha: '2027-01-01', caso: 'desde_la_carga', conPartidas: true, nueva: '2027-02-01' },
      'Deje la fecha en el 01/01/2027.',
    ],
    [
      'posterior alcanzado con partidas',
      { fecha: '2027-02-01', caso: 'posterior', conPartidas: true, nueva: '2027-03-01' },
      'Puede elegir una fecha anterior al 01/02/2027.',
    ],
    [
      'posterior alcanzado sin partidas',
      { fecha: '2027-02-01', caso: 'posterior', conPartidas: false, nueva: '2027-02-01' },
      'Desde el inicio de la empresa en Arrancar',
    ],
    [
      'posterior sin partidas, sin reprocesar entre los pasos',
      { fecha: '2027-02-01', caso: 'posterior', conPartidas: false, nueva: '2027-03-01' },
      'Entre un paso y otro no vuelva a procesar los hechos',
    ],
  ] as const)('%s, rechaza con la salida', async (_, { fecha, caso, conPartidas, nueva }, salida) => {
    await iniciada(fecha, caso, conPartidas);

    const cambio = cambiarA(nueva);

    await expect(cambio).rejects.toThrow(FechaDeInicioConContabilidadEmpezada);
    await expect(cambio).rejects.toThrow(salida);
  });
});
