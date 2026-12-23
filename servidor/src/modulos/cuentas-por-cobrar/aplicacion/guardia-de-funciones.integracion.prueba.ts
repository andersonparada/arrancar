import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configuracion } from '../../../configuracion.js';
import { definicionesModulos } from '../../indice.js';
import { bd, grupoConexiones } from '../../core/base-datos/conexion.js';
import { migrarModulos } from '../../core/base-datos/migrador.js';
import { bdPropietario } from '../../core/base-datos/sembrado-de-prueba.soporte.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { UnidadDeTrabajoPostgres } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { cuentas } from '../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { establecerRegistroModulos } from '../../core/modulos-sistema/registro-global.js';
import { RegistroModulos } from '../../core/modulos-sistema/registro-modulos.js';
import { CandadoDeFuncionesDrizzle } from '../infraestructura/persistencia/candado-de-funciones.drizzle.js';
import { funcionesDeEmpresa } from '../infraestructura/persistencia/funciones-de-empresa.tablas.js';
import { FuncionesDeLaEmpresaDrizzle } from '../infraestructura/persistencia/funciones-de-la-empresa.drizzle.js';
import { CasoDeUsoConFuncion, GuardiaDeFunciones, requiere, segunLaOperacion } from './guardia-de-funciones.js';
import { vaciarTablas } from '../../core/base-datos/vaciar-tablas.soporte.js';

/** Vende a crédito, pero espera a que la prueba lo suelte para poder mantener tomado el candado compartido. */
class VentaACreditoDePrueba extends CasoDeUsoConFuncion<Promise<void> | undefined, string> {
  readonly requisito = requiere('credito');

  protected async correr(_operador: Operador, espera: Promise<void> | undefined): Promise<string> {
    await espera;
    return 'vendido';
  }
}

/** Como la venta: no exige una función fija; después del candado lee si la caja está encendida. */
class VentaSegunLasFuncionesDePrueba extends CasoDeUsoConFuncion<void, boolean> {
  readonly requisito = segunLaOperacion('Decide por sí misma según las funciones encendidas');

  protected async correr(): Promise<boolean> {
    return (await funciones.leer())!.caja;
  }
}

const unidadDeTrabajo = new UnidadDeTrabajoPostgres(bd);
const funciones = new FuncionesDeLaEmpresaDrizzle();
const candado = new CandadoDeFuncionesDrizzle();
const guardia = new GuardiaDeFunciones({ unidadDeTrabajo, funciones, candado });
const vender = new VentaACreditoDePrueba(guardia);
const venderSegunFunciones = new VentaSegunLasFuncionesDePrueba(guardia);
let operador: Operador;

/** Una compuerta que la prueba abre cuando quiere. */
function compuerta() {
  let abrir!: () => void;
  const abierta = new Promise<void>((resolver) => (abrir = resolver));
  return { abierta, abrir };
}

const pausar = (milisegundos: number) => new Promise<void>((resolver) => setTimeout(resolver, milisegundos));

/** Resuelve `'pendiente'` si la promesa no termina en el tiempo dado, sin esperarla de más. */
const estadoDe = (promesa: Promise<unknown>, milisegundos = 300) =>
  Promise.race([
    promesa.then(
      () => 'terminada',
      () => 'terminada',
    ),
    pausar(milisegundos).then(() => 'pendiente'),
  ]);

beforeAll(async () => {
  establecerRegistroModulos(new RegistroModulos(definicionesModulos));
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  await vaciarTablas(bdPropietario.$client, ['core.cuentas', 'core.usuarios']);
  const [cuenta] = await bd.insert(cuentas).values({ nombre: 'Cuenta de funciones' }).returning();
  const [usuario] = await bd
    .insert(usuarios)
    .values({ usuario: 'funcionesconc', nombres: 'Funciones', hashContrasena: 'x' })
    .returning();
  const [empresa] = await bdPropietario
    .insert(empresas)
    .values({ cuentaId: cuenta!.id, nombre: 'Empresa de funciones' })
    .returning();
  operador = { cuentaId: cuenta!.id, usuarioId: usuario!.id, empresaId: empresa!.id, esSuperacceso: false };
});

beforeEach(async () => {
  await bdPropietario
    .update(funcionesDeEmpresa)
    .set({ caja: false, credito: true, cartera: true, controlDeExistencias: true })
    .where(eq(funcionesDeEmpresa.empresaId, operador.empresaId));
});

afterAll(async () => {
  await grupoConexiones.end();
});

describe('el candado de las funciones ordena a quien opera con quien las cambia (§24.10-S2)', () => {
  it('A apaga el crédito y espera; B vende a crédito, queda esperando y al final recibe credito_no_disponible', async () => {
    const aTieneElCandado = compuerta();
    const soltarA = compuerta();
    const apagarElCredito = unidadDeTrabajo.ejecutar(operador, async () => {
      await candado.tomarExclusivo();
      await funciones.guardar({ caja: false, credito: false, cartera: true, controlDeExistencias: true });
      aTieneElCandado.abrir();
      await soltarA.abierta;
    });
    await aTieneElCandado.abierta;

    const venta = vender.ejecutar(operador, undefined);
    const mientrasTanto = await estadoDe(venta);
    soltarA.abrir();
    await apagarElCredito;

    expect(mientrasTanto).toBe('pendiente');
    await expect(venta).rejects.toMatchObject({ codigo: 'credito_no_disponible' });
  });

  it('con la función encendida y nadie cambiándola, la venta pasa', async () => {
    await expect(vender.ejecutar(operador, undefined)).resolves.toBe('vendido');
  });

  it('quien cambia las funciones espera a lo que ya está operando, y si tarda más de lo acotado recibe funciones_ocupadas', async () => {
    const soltarVenta = compuerta();
    const ventaLarga = vender.ejecutar(operador, soltarVenta.abierta);
    await pausar(200);

    const cambio = unidadDeTrabajo.ejecutar(operador, () => candado.tomarExclusivo());

    await expect(cambio).rejects.toMatchObject({ codigo: 'funciones_ocupadas' });
    soltarVenta.abrir();
    await expect(ventaLarga).resolves.toBe('vendido');
  });

  it('si la venta termina a tiempo, quien cambia las funciones consigue el candado', async () => {
    const soltarVenta = compuerta();
    const ventaCorta = vender.ejecutar(operador, soltarVenta.abierta);
    await pausar(200);

    const cambio = unidadDeTrabajo.ejecutar(operador, () => candado.tomarExclusivo());
    soltarVenta.abrir();

    await expect(ventaCorta).resolves.toBe('vendido');
    await expect(cambio).resolves.toBeUndefined();
  });

  it('el candado de una empresa no frena a otra', async () => {
    const [otraEmpresa] = await bdPropietario
      .insert(empresas)
      .values({ cuentaId: operador.cuentaId, nombre: 'Otra empresa de funciones' })
      .returning();
    const deLaOtra = { ...operador, empresaId: otraEmpresa!.id };
    const soltarVenta = compuerta();
    const ventaLarga = vender.ejecutar(operador, soltarVenta.abierta);
    await pausar(200);

    await expect(unidadDeTrabajo.ejecutar(deLaOtra, () => candado.tomarExclusivo())).resolves.toBeUndefined();

    soltarVenta.abrir();
    await ventaLarga;
  });

  it('una venta que decide según las funciones espera al candado y lee la caja ya encendida', async () => {
    const aTieneElCandado = compuerta();
    const soltarA = compuerta();
    const encenderLaCaja = unidadDeTrabajo.ejecutar(operador, async () => {
      await candado.tomarExclusivo();
      await funciones.guardar({ caja: true, credito: true, cartera: true, controlDeExistencias: true });
      aTieneElCandado.abrir();
      await soltarA.abierta;
    });
    await aTieneElCandado.abierta;

    const venta = venderSegunFunciones.ejecutar(operador);
    const mientrasTanto = await estadoDe(venta);
    soltarA.abrir();
    await encenderLaCaja;

    expect(mientrasTanto).toBe('pendiente');
    await expect(venta).resolves.toBe(true);
  });
});
