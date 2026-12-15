import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/catalogos';
const PRODUCTOS = '/api/ganaderia/productos-sanitarios';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

const producto = (nombre: string, retiroDeCarne: number, activo: boolean) => ({
  nombre,
  tipo: 'vacuna',
  principioActivo: null,
  diasDeRetiroDeLeche: 2,
  diasDeRetiroDeCarne: retiroDeCarne,
  dosisSugerida: '5',
  unidadDeDosis: 'ml',
  articuloId: null,
  activo,
});

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Sanidad',
    usuario: 'propietariosanidad',
    modulos: ['terceros', 'libro-de-compras', 'inventarios', 'parcelas', 'ganaderia'],
  });
  await cuenta.propietario.post(PRODUCTOS, producto('Zeta vacuna', 21, true));
  await cuenta.propietario.post(PRODUCTOS, producto('Alfa vacuna', 7, true));
  await cuenta.propietario.post(PRODUCTOS, producto('Beta inactiva', 0, false));
});

describe('productos para aplicar en las listas de Ganadería', () => {
  it('quien registra aplicaciones recibe los productos activos con sus retiros, por nombre, sin ver el catálogo', async () => {
    const aplicador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Esteban',
      apellidos: 'Sanitario',
      permisos: ['ganaderia.sanidad.ver', 'ganaderia.sanidad.crear'],
    });

    const respuesta = await aplicador.get(RUTA);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.productosSanitarios).toEqual([
      expect.objectContaining({ nombre: 'Alfa vacuna', diasDeRetiroDeLeche: 2, diasDeRetiroDeCarne: 7 }),
      expect.objectContaining({
        nombre: 'Zeta vacuna',
        diasDeRetiroDeCarne: 21,
        unidadDeDosis: 'ml',
        articuloId: null,
      }),
    ]);
    expect(respuesta.cuerpo.articulos).toEqual([]);
  });

  it('quien solo ve sanidad no recibe los productos: 403', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lector',
      apellidos: 'Sanitario',
      permisos: ['ganaderia.sanidad.ver'],
    });

    expect((await lector.get(RUTA)).estado).toBe(403);
  });
});
