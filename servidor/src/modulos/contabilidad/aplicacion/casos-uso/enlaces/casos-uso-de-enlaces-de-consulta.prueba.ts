import { beforeEach, describe, expect, it } from 'vitest';
import { revisarEnlacesRepetidos } from './enlaces-de-excel.js';
import { EnlaceInvalido } from '../../../dominio/errores.js';
import { armarEscenarioDeEnlaces, operador } from '../../../pruebas/escenario-de-enlaces.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDeEnlaces>>;

beforeEach(async () => {
  e = await armarEscenarioDeEnlaces();
});

describe('listar roles y llaves', () => {
  it('lista solo los roles de los módulos activos, con sus enlaces', async () => {
    const banco = await e.crearDetalle();
    await e.guardar.ejecutar(operador, {
      rol: 'cuenta_bancaria',
      solicitud: { llave: 'banco-1', cuentaId: banco.id },
    });

    const roles = await e.listar.ejecutar(operador);

    const claves = roles.map(({ rol }) => rol);
    expect(claves).toContain('cuenta_bancaria');
    expect(claves).toContain('puente_de_apertura');
    expect(claves).not.toContain('iva_credito_fiscal');
    expect(roles.find(({ rol }) => rol === 'cuenta_bancaria')).toMatchObject({
      admiteLlave: true,
      nombreDeLlave: 'Cuenta bancaria',
      enlaces: [{ llave: 'banco-1' }],
    });
  });

  it('las llaves salen ordenadas por nombre y un rol sin llave no ofrece ninguna', async () => {
    const llaves = await e.llaves.ejecutar(operador, 'cuenta_bancaria');

    expect(llaves.map(({ nombre }) => nombre)).toEqual(['Cuenta de ahorro', 'Cuenta monetaria']);
    expect(await e.llaves.ejecutar(operador, 'iva_credito_fiscal')).toEqual([]);
  });
});

describe('importar una fila de Excel', () => {
  it('busca la llave por su nombre, sin importar mayúsculas ni tildes', async () => {
    const banco = await e.crearDetalle();

    const enlace = await e.desdeExcel.ejecutar(operador, {
      rol: 'cuenta_bancaria',
      llaveNombre: ' CUENTA de AHORRO ',
      cuentaId: banco.id,
    });

    expect(enlace).toMatchObject({ llave: 'banco-2', llaveNombre: 'Cuenta de ahorro' });
  });

  it('una fila sin llave enlaza el rol para todo; un nombre desconocido se rechaza en su columna', async () => {
    const banco = await e.crearDetalle();

    const general = await e.desdeExcel.ejecutar(operador, {
      rol: 'cuenta_bancaria',
      llaveNombre: null,
      cuentaId: banco.id,
    });
    const error = await e.desdeExcel
      .ejecutar(operador, { rol: 'cuenta_bancaria', llaveNombre: 'No existe', cuentaId: banco.id })
      .catch((e: EnlaceInvalido) => e);

    expect(general.llave).toBeNull();
    expect(error).toBeInstanceOf(EnlaceInvalido);
    expect((error as EnlaceInvalido).detalles).toEqual({ campo: 'llaveNombre' });
  });
});

describe('revisar el lote de un Excel', () => {
  const fila = (numero: number, rol: 'proveedores' | 'iva_credito_fiscal', llaveNombre: string | null) => ({
    numero,
    solicitud: { rol, llaveNombre, cuentaId: `cuenta-${numero}` },
  });

  it('rechaza la segunda fila con el mismo rol y llave, aunque cambie la cuenta o el uso de mayúsculas', () => {
    const errores = revisarEnlacesRepetidos([
      fila(2, 'proveedores', 'Insumos'),
      fila(3, 'iva_credito_fiscal', null),
      fila(4, 'proveedores', ' insumos '),
    ]);

    expect(errores).toEqual([expect.objectContaining({ fila: 4, columna: 'Llave' })]);
  });

  it('acepta el mismo rol con llaves distintas, o una con llave y otra sin ella', () => {
    expect(
      revisarEnlacesRepetidos([
        fila(2, 'proveedores', 'Insumos'),
        fila(3, 'proveedores', 'Otros'),
        fila(4, 'proveedores', null),
      ]),
    ).toEqual([]);
  });
});

describe('el encabezado de cada rol (MOD-VIS-5)', () => {
  it('es el primer módulo activo que lo usa', async () => {
    const roles = await e.listar.ejecutar(operador);

    expect(roles.find(({ rol }) => rol === 'cuenta_bancaria')?.grupo).toEqual({ clave: 'bancos', nombre: 'BANCOS' });
  });

  it('lo enlazado que ya no pide ningún módulo activo se sigue viendo, aparte', async () => {
    const cuenta = await e.crearDetalle();
    await e.guardar.ejecutar(operador, { rol: 'iva_credito_fiscal', solicitud: { llave: null, cuentaId: cuenta.id } });

    const roles = await e.listar.ejecutar(operador);

    expect(roles.find(({ rol }) => rol === 'iva_credito_fiscal')).toMatchObject({
      grupo: { clave: 'guardados' },
      enlaces: [{ cuentaId: cuenta.id }],
    });
    expect(roles.map(({ rol }) => rol)).not.toContain('iva_no_acreditable');
  });
});
