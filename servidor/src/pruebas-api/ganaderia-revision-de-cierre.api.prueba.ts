import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { fijarFechaDeInicio, rutaDeCarga } from './soporte/escenario-de-saldos-de-activos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { nuevoAnimalDeReporte } from './ganaderia-reportes.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let fincaA: string;
let fincaB: string;

const revisionDeGanaderia = async () => {
  const { cuerpo } = await cuenta.propietario.get(rutaDeCarga(cuenta, 'revision-de-cierre'));
  const modulos = (cuerpo.modulos ?? cuerpo) as {
    nombreDelModulo: string;
    cifras: Record<string, unknown>[];
    hallazgos: unknown[];
    resumen: string;
  }[];
  return modulos.find((m) => m.nombreDelModulo === 'Ganadería');
};

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'RevisionGan', usuario: 'propietariorevisiongan', modulos });
  fincaA = await crearLocalidadDePrueba(cuenta.propietario, 'RV-A');
  fincaB = await crearLocalidadDePrueba(cuenta.propietario, 'RV-B');
  await fijarFechaDeInicio(cuenta, '2026-07-01');
});

describe('Ganadería en la revisión del cierre de la carga inicial', () => {
  it('sin animales en el hato al corte no dice nada', async () => {
    expect(await revisionDeGanaderia()).toBeUndefined();
  });

  it('cuenta las cabezas de todas las fincas al día anterior al inicio y avisa de las que no tienen peso al alta', async () => {
    await nuevoAnimalDeReporte(cuenta, fincaA, { fechaDeAlta: '2026-03-01' });
    await nuevoAnimalDeReporte(cuenta, fincaB, { fechaDeAlta: '2026-03-01' });
    await nuevoAnimalDeReporte(cuenta, fincaB, { fechaDeAlta: '2026-08-01' });

    const revision = await revisionDeGanaderia();

    expect(revision).toMatchObject({ resumen: expect.stringContaining('Propias: 2') });
    expect(revision?.cifras[0]).toMatchObject({ clave: 'cabezas_en_el_hato', tipo: 'cantidad', valor: '2' });
    expect(revision?.hallazgos).toEqual([
      expect.objectContaining({ codigo: 'animales_sin_peso_al_alta', nivel: 'aviso' }),
    ]);
  });
});
