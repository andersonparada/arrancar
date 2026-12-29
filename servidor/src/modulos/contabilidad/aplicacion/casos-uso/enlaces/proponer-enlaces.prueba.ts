import { beforeEach, describe, expect, it } from 'vitest';
import { armarEscenarioDeEnlaces, operador, solicitudDeCuenta } from '../../../pruebas/escenario-de-enlaces.soporte.js';
import { LlavesFijas, ModulosActivosFijos } from '../../../pruebas/dobles-de-enlaces.js';
import { ProponerEnlaces } from './proponer-enlaces.js';

const APORTE = { llave: 'aporte', nombre: 'Aporte de socios', activo: true };
const RETIRO = { llave: 'retiro', nombre: 'Retiro de socios', activo: true };

let e: Awaited<ReturnType<typeof armarEscenarioDeEnlaces>>;
let aporte: string;

const proponer = (modulos = ['bancos', 'contabilidad'], llaves = [APORTE, RETIRO]) =>
  new ProponerEnlaces({
    ...e.dependencias,
    llaves: new LlavesFijas({ concepto_bancario: llaves }),
    modulosActivos: new ModulosActivosFijos(modulos),
  }).ejecutar(operador);

const grupo = (codigo: string, nombre: string) =>
  e.crearDetalle({ codigo, nombre, esDeDetalle: false, rubro: null, naturaleza: 'acreedora' });

beforeEach(async () => {
  e = await armarEscenarioDeEnlaces();
  await grupo('3', 'Patrimonio');
  await grupo('3.1', 'Capital y resultados');
  const cuenta = await e.crearDetalle(
    solicitudDeCuenta({
      codigo: '3.1.02',
      nombre: 'Aportes del propietario',
      naturaleza: 'acreedora',
      rubro: 'capital',
      claseDeFlujo: 'financiamiento',
    }),
  );
  aporte = cuenta.id;
});

describe('proponer los enlaces de fábrica que faltan', () => {
  it('propone el del concepto sin cuenta propia cuando la cuenta sugerida existe', async () => {
    expect(await proponer()).toEqual([
      {
        rol: 'concepto_bancario',
        llave: 'aporte',
        llaveNombre: 'Aporte de socios',
        cuentaId: aporte,
        cuentaCodigo: '3.1.02',
        cuentaNombre: 'Aportes del propietario',
      },
    ]);
  });

  it('no propone lo ya enlazado, lo renombrado ni con Bancos apagado', async () => {
    expect(await proponer(['contabilidad'])).toEqual([]);
    expect(await proponer(undefined, [{ ...APORTE, nombre: 'Aporte del dueño' }])).toEqual([]);

    await e.guardarCon(new LlavesFijas({ concepto_bancario: [APORTE] })).ejecutar(operador, {
      rol: 'concepto_bancario',
      solicitud: { llave: 'aporte', cuentaId: aporte },
    });

    expect(await proponer()).toEqual([]);
  });
});
