/** PRO-8g: la cuenta de la caja de los turnos hace falta para quien vende con turnos, aunque no tenga la caja. */
import { beforeAll, describe, expect, it } from 'vitest';
import { empresaConInicio } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const MODULOS = ['terceros', 'contabilidad', 'cuentas-por-cobrar'];
let cuenta: CuentaDePrueba;
let otra: CuentaDePrueba;

type Rol = { rol: string; haceFalta: boolean; segunOperacion: boolean };

const cajaDeVentas = async (cliente: CuentaDePrueba['propietario']): Promise<Rol> =>
  (await cliente.get('/api/contabilidad/enlaces')).cuerpo.find((r: Rol) => r.rol === 'caja_de_ventas');

beforeAll(async () => {
  cuenta = await empresaConInicio(entorno, { nombre: 'Con turnos', usuario: 'propietarioturnos', modulos: MODULOS });
  otra = await empresaConInicio(entorno, { nombre: 'Sin turnos', usuario: 'propietariosinturnos', modulos: MODULOS });
});

describe('la caja de los turnos en Enlaces contables', () => {
  it('es «solo si la usa» hasta que hay una caja con turnos, y entonces hace falta', async () => {
    expect(await cajaDeVentas(cuenta.propietario)).toMatchObject({ haceFalta: false, segunOperacion: true });

    const caja = await cuenta.propietario.post('/api/cuentas-por-cobrar/cajas', {
      ...{ nombre: 'Mostrador', localidadId: null, bodegaId: null, activa: true },
    });
    expect(caja.estado, JSON.stringify(caja.cuerpo)).toBe(201);
    const contador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lleva',
      apellidos: 'Enlaces',
      permisos: ['contabilidad.enlaces.ver'],
    });

    expect(await cajaDeVentas(cuenta.propietario)).toMatchObject({ haceFalta: true, segunOperacion: false });
    expect(await cajaDeVentas(contador)).toMatchObject({ haceFalta: true, segunOperacion: false });
    expect(await cajaDeVentas(otra.propietario)).toMatchObject({ haceFalta: false, segunOperacion: true });
  });
});
