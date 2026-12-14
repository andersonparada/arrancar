import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const BAJAS = '/api/ganaderia/bajas';
const VENTAS = '/api/ganaderia/ventas';
const COMPRAS = '/api/ganaderia/compras';
const CIERRE = '/api/ganaderia/cierre';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let finca: string;
let contador = 0;
let compraId: string;
let ventaId: string;
let bajaId: string;
let animalDeLaVenta: string;
let animalSinSalida: string;

const nuevoAnimal = async (): Promise<string> => {
  const creado = await cuenta.propietario.post('/api/ganaderia/animales', {
    arete: `CS${++contador}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'cria',
    categoria: 'vaca',
    fechaDeNacimiento: '2025-03-01',
    fechaDeAlta: '2026-02-01',
    localidadId: finca,
    fierroAjeno: 'Fierro X',
  });
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
};

const datosDeCompra = (fecha: string) => ({
  fecha,
  localidadId: finca,
  proveedor: 'Finca Vecina',
  animales: [
    {
      arete: `CC${++contador}`,
      especie: 'bovino',
      sexo: 'hembra',
      proposito: 'cria',
      categoria: 'vaca',
      fechaDeNacimiento: '2025-03-01',
      fierroAjeno: 'Fierro X',
    },
  ],
});

const codigoDe = (respuesta: { estado: number; cuerpo: { error?: { codigo: string } } }) =>
  `${respuesta.estado} ${respuesta.cuerpo.error?.codigo}`;

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'CierreSalidas', usuario: 'propietariocierresal', modulos });
  finca = await crearLocalidadDePrueba(cuenta.propietario, 'CSA-1');
  const propietario = cuenta.propietario;
  compraId = (await propietario.post(COMPRAS, datosDeCompra('2026-03-01'))).cuerpo.compra.id as string;
  animalDeLaVenta = await nuevoAnimal();
  ventaId = (
    await propietario.post(VENTAS, { fecha: '2026-03-02', animalIds: [animalDeLaVenta], cliente: 'Coyote Pérez' })
  ).cuerpo.venta.id as string;
  bajaId = (
    await propietario.post(BAJAS, {
      animalId: await nuevoAnimal(),
      fecha: '2026-03-03',
      tipo: 'muerte',
      causa: 'enfermedad',
    })
  ).cuerpo.baja.id as string;
  animalSinSalida = await nuevoAnimal();
  expect((await propietario.post(`${CIERRE}/cerrar`, { fecha: '2026-06-30' })).estado).toBe(200);
});

describe('el cierre de Ganadería en compras, ventas y bajas', () => {
  it('rechaza registrar compras, ventas y bajas con fecha dentro del período cerrado', async () => {
    const propietario = cuenta.propietario;
    const animalId = animalSinSalida;

    const compra = await propietario.post(COMPRAS, datosDeCompra('2026-04-01'));
    const venta = await propietario.post(VENTAS, { fecha: '2026-04-01', animalIds: [animalId], cliente: 'Comprador' });
    const baja = await propietario.post(BAJAS, {
      animalId,
      fecha: '2026-04-01',
      tipo: 'robo',
      detalleDeCausa: 'Se lo llevaron',
    });

    expect([compra, venta, baja].map(codigoDe)).toEqual(Array(3).fill('422 periodo_cerrado_en_ganaderia'));
  });

  it('rechaza anular lo que cae en el período cerrado y no toca a los animales', async () => {
    const propietario = cuenta.propietario;
    const motivo = { motivo: 'Fue un error de captura' };

    const compra = await propietario.post(`${COMPRAS}/${compraId}/anulacion`, motivo);
    const venta = await propietario.post(`${VENTAS}/${ventaId}/anulacion`, motivo);
    const baja = await propietario.post(`${BAJAS}/${bajaId}/anulacion`, motivo);

    expect([compra, venta, baja].map(codigoDe)).toEqual(Array(3).fill('422 periodo_cerrado_en_ganaderia'));
    expect((await propietario.get(`${VENTAS}/${ventaId}`)).cuerpo.estado).toBe('vigente');
  });

  it('ligar el documento de una venta cerrada no lo frena el cierre, y tras reabrir ya se puede anular', async () => {
    const propietario = cuenta.propietario;

    const ligar = await propietario.post(`${VENTAS}/${ventaId}/documento`, {
      modulo: 'libro-de-ventas',
      referencia: crypto.randomUUID(),
    });
    const reabierto = await propietario.post(`${CIERRE}/reabrir`, {
      fecha: '2026-01-31',
      motivo: 'Corregir las salidas',
    });
    const anulada = await propietario.post(`${VENTAS}/${ventaId}/anulacion`, { motivo: 'Fue un error de captura' });

    expect(codigoDe(ligar)).not.toContain('periodo_cerrado_en_ganaderia');
    expect(reabierto.estado).toBe(200);
    expect(anulada.cuerpo).toMatchObject({ estado: 'anulado' });
  });
});
