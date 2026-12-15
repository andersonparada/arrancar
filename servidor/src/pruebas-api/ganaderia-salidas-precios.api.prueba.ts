import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { AyudantesDeSanidad } from './soporte/ayudantes-de-sanidad.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const VENTAS = '/api/ganaderia/ventas';
const COMPRAS = '/api/ganaderia/compras';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let sinVer: ClienteApi;
let finca: string;
let ayudantes: AyudantesDeSanidad;
let contador = 0;

const PERMISOS = [
  'empresas.localidades.ver',
  'empresas.localidades.crear',
  'empresas.tipos-de-localidad.ver',
  'ganaderia.animales.ver',
  'ganaderia.animales.crear',
  'ganaderia.ventas.crear',
  'ganaderia.ventas.anular',
  'ganaderia.compras.crear',
  'ganaderia.compras.anular',
];

const comprar = (cliente: ClienteApi) =>
  cliente.post(COMPRAS, {
    fecha: '2026-03-01',
    localidadId: finca,
    proveedor: 'Finca Vecina',
    precioTotal: '9000.00',
    moneda: 'GTQ',
    precioIncluyeIva: false,
    animales: [
      {
        arete: `PR${++contador}`,
        especie: 'bovino',
        sexo: 'hembra',
        proposito: 'cria',
        categoria: 'vaca',
        fechaDeNacimiento: '2025-03-01',
        fierroAjeno: 'Fierro X',
      },
    ],
  });

const vender = async (cliente: ClienteApi) =>
  cliente.post(VENTAS, {
    fecha: '2026-10-01',
    animalIds: [await ayudantes.nuevoAnimal({ localidadId: finca, arete: `PV${++contador}` })],
    cliente: 'Coyote Pérez',
    pesoTotalKg: '400',
    precioPorKg: '12.50',
    precioTotal: '5000.00',
    moneda: 'GTQ',
  });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Precios',
    usuario: 'propietarioprecios',
    modulos: ['terceros', 'parcelas', 'ganaderia'],
  });
  sinVer = await crearUsuarioConPermisos(entorno, cuenta, { nombres: 'Sin', apellidos: 'Ver', permisos: PERMISOS });
  finca = await crearLocalidadDePrueba(sinVer, 'PRE-1');
  ayudantes = new AyudantesDeSanidad(cuenta, finca);
});

const sinPrecios = (ficha: Record<string, unknown>) => {
  for (const campo of ['precioPorKg', 'precioTotal', 'moneda', 'precioIncluyeIva'])
    expect(ficha).not.toHaveProperty(campo);
};

describe('los precios de las ventas fuera de los GET', () => {
  it('al registrar y anular, quien no tiene ganaderia.ventas.ver no los recibe y quien sí los ve', async () => {
    const registrada = await vender(sinVer);
    const anulada = await sinVer.post(`${VENTAS}/${registrada.cuerpo.venta.id}/anulacion`, {
      motivo: 'Error de registro',
    });
    const propia = await vender(cuenta.propietario);

    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
    sinPrecios(registrada.cuerpo.venta);
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    sinPrecios(anulada.cuerpo);
    expect(propia.cuerpo.venta).toMatchObject({ precioTotal: '5000.00', moneda: 'GTQ' });
  });
});

describe('los precios de las compras fuera de los GET', () => {
  it('al registrar y anular, quien no tiene ganaderia.compras.ver no los recibe y quien sí los ve', async () => {
    const registrada = await comprar(sinVer);
    const anulada = await sinVer.post(`${COMPRAS}/${registrada.cuerpo.compra.id}/anulacion`, {
      motivo: 'Error de registro',
    });
    const propia = await comprar(cuenta.propietario);

    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
    sinPrecios(registrada.cuerpo.compra);
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    sinPrecios(anulada.cuerpo);
    expect(propia.cuerpo.compra).toMatchObject({ precioTotal: '9000.00', moneda: 'GTQ' });
  });
});
