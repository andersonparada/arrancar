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
        advertencia: expect.stringContaining('sociedad'),
      },
    ]);
  });

  it('propone también comisiones, sin advertencia y ordenadas por nombre', async () => {
    const gastos = { esDeDetalle: false, rubro: null, tipo: 'resultados', naturaleza: 'deudora' } as const;
    await e.crearDetalle({ codigo: '5', nombre: 'Gastos', ...gastos });
    await e.crearDetalle({ codigo: '5.1', nombre: 'Gastos de operación', ...gastos });
    await e.crearDetalle(
      solicitudDeCuenta({
        codigo: '5.1.15',
        nombre: 'Comisiones y cargos del banco',
        naturaleza: 'deudora',
        tipo: 'resultados',
        rubro: 'gastos_financieros',
        claseDeFlujo: null,
      }),
    );
    const comisiones = { llave: 'comisiones', nombre: 'Comisiones bancarias', activo: true };

    const propuestas = await proponer(undefined, [comisiones, APORTE]);

    expect(propuestas.map(({ llaveNombre, advertencia }) => [llaveNombre, advertencia === null])).toEqual([
      ['Aporte de socios', false],
      ['Comisiones bancarias', true],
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

  it('«Pago a proveedores» va a 1.1.19 y, si «Pagos por aplicar» ya tiene otra cuenta, a esa misma', async () => {
    await grupo('1', 'Activo');
    await grupo('1.1', 'Activo corriente');
    const detalle = { naturaleza: 'deudora', rubro: 'cuentas_por_cobrar', claseDeFlujo: 'operacion' } as const;
    await e.crearDetalle(
      solicitudDeCuenta({ ...detalle, codigo: '1.1.19', nombre: 'Anticipos a proveedores y pagos por aplicar' }),
    );
    const otra = await e.crearDetalle(solicitudDeCuenta({ ...detalle, codigo: '1.1.20', nombre: 'Otros anticipos' }));
    const pago = { llave: 'pago', nombre: 'Pago a proveedores', activo: true };

    expect(await proponer(undefined, [pago])).toEqual([expect.objectContaining({ cuentaCodigo: '1.1.19' })]);

    await e.guardar.ejecutar(operador, { rol: 'pagos_por_aplicar', solicitud: { llave: null, cuentaId: otra.id } });

    expect(await proponer(undefined, [pago])).toEqual([expect.objectContaining({ cuentaId: otra.id })]);
  });
});
