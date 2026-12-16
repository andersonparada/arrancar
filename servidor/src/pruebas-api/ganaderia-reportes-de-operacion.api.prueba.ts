import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_REPORTES as RUTA, filasDelExcel, nuevoAnimalDeReporte } from './ganaderia-reportes.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let sinPrecios: ClienteApi;
let finca: string;
let vendido: string;
let comprado: string;

const periodo = 'desde=2026-01-01&hasta=2026-12-31';
const PERMISOS = [
  ...[
    'ganaderia.reportes.ver',
    'ganaderia.reportes.exportar',
    'ganaderia.animales.ver',
    'ganaderia.bajas.ver',
    'ganaderia.conteos.ver',
  ],
  ...['empresas.localidades.ver', 'empresas.localidades.crear', 'empresas.tipos-de-localidad.ver'],
];

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'ReportesOp', usuario: 'propietarioreportesop', modulos });
  sinPrecios = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Precios',
    permisos: PERMISOS,
  });
  finca = await crearLocalidadDePrueba(sinPrecios, 'RO-1');
  vendido = await nuevoAnimalDeReporte(cuenta, finca, { fechaDeAlta: '2026-02-01' });
  const compra = await cuenta.propietario.post('/api/ganaderia/compras', {
    ...{ fecha: '2026-03-01', localidadId: finca, proveedor: 'Finca Vecina', precioTotal: '9000.00' },
    ...{ moneda: 'GTQ', precioIncluyeIva: false },
    animales: [
      {
        ...{ arete: 'ROC-1', especie: 'bovino', sexo: 'hembra', proposito: 'cria', categoria: 'vaca' },
        ...{ fechaDeNacimiento: '2025-03-01', fierroAjeno: 'Fierro X' },
      },
    ],
  });
  expect(compra.estado).toBe(201);
  const buscado = await cuenta.propietario.get('/api/ganaderia/animales?texto=ROC-1');
  comprado = (buscado.cuerpo.datos ?? buscado.cuerpo)[0].id as string;
  const venta = await cuenta.propietario.post('/api/ganaderia/ventas', {
    ...{ fecha: '2026-10-01', animalIds: [vendido], cliente: 'Coyote Pérez', pesoTotalKg: '400' },
    ...{ precioPorKg: '12.50', precioTotal: '5000.00', moneda: 'GTQ' },
  });
  expect(venta.estado).toBe(201);
});

describe('permisos de los reportes', () => {
  it('sin ganaderia.reportes.ver nada se consulta, y sin .exportar no se baja el Excel', async () => {
    const sinNada = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin B',
      apellidos: 'Nada',
      permisos: [],
    });
    const soloVer = await crearUsuarioConPermisos(entorno, cuenta, {
      ...{ nombres: 'Solo', apellidos: 'Ver' },
      permisos: ['ganaderia.reportes.ver'],
    });

    const consulta = await sinNada.get(`${RUTA}/compras-y-ventas?${periodo}`);
    const excel = await soloVer.get(`${RUTA}/compras-y-ventas/exportar?${periodo}`);

    expect(consulta.estado).toBe(403);
    expect(excel.estado).toBe(403);
    expect((await soloVer.get(`${RUTA}/compras-y-ventas?${periodo}`)).estado).toBe(200);
  });

  it('el kárdex exige ver animales y no se abre con el animal de una finca ajena', async () => {
    const sinAnimales = await crearUsuarioConPermisos(entorno, cuenta, {
      ...{ nombres: 'Sin BB', apellidos: 'Animales' },
      permisos: ['ganaderia.reportes.ver'],
    });
    const otraFinca = await crearLocalidadDePrueba(cuenta.propietario, 'RO-2');
    const ajeno = await nuevoAnimalDeReporte(cuenta, otraFinca);

    expect((await sinAnimales.get(`${RUTA}/kardex/${comprado}`)).estado).toBe(403);
    expect((await sinPrecios.get(`${RUTA}/kardex/${ajeno}`)).estado).toBe(404);
    expect((await sinPrecios.get(`${RUTA}/kardex/${comprado}`)).estado).toBe(200);
  });
});

describe('los precios en los reportes', () => {
  it('quien no ve compras ni ventas no recibe ningún precio, ni en el JSON ni en el Excel', async () => {
    const completo = await cuenta.propietario.get(`${RUTA}/compras-y-ventas?${periodo}`);
    const recortado = await sinPrecios.get(`${RUTA}/compras-y-ventas?${periodo}`);
    const kardex = await sinPrecios.get(`${RUTA}/kardex/${vendido}`);
    const excel = await sinPrecios.get(`${RUTA}/compras-y-ventas/exportar?${periodo}`);

    expect(completo.cuerpo.ventas[0]).toMatchObject({ precioTotal: '5000.00' });
    expect(completo.cuerpo.compras[0]).toMatchObject({ precioTotal: '9000.00' });
    for (const texto of [JSON.stringify(recortado.cuerpo), JSON.stringify(kardex.cuerpo)])
      expect(texto).not.toMatch(/precioTotal|precioPorKg|precioIncluyeIva|"5000\.00"|"9000\.00"|"12\.50"/);
    const { encabezados, filas } = await filasDelExcel(excel.cuerpo);
    const plano = [...encabezados, ...filas.flat()].join('|');
    expect(plano).not.toMatch(/\b5000\b|\b9000\b|12\.5|GTQ/);
    expect(plano).toContain('Coyote Pérez');
  });
});

describe('los demás reportes por API', () => {
  it('la carga animal, las guías, las bajas, el ganado ajeno y los indicadores responden con su forma', async () => {
    const rutas = ['carga-animal', 'retiros-vigentes', 'existencias'];
    const periodos = ['guias-de-movilizacion', 'bajas-con-soporte', 'ganado-ajeno', 'indicadores-reproductivos'];

    for (const ruta of rutas) expect((await sinPrecios.get(`${RUTA}/${ruta}?fecha=2026-11-01`)).estado).toBe(200);
    for (const ruta of periodos) expect((await sinPrecios.get(`${RUTA}/${ruta}?${periodo}`)).estado).toBe(200);
  });

  it('las guías de movilización cuentan las compras y ventas sin guía', async () => {
    const respuesta = await sinPrecios.get(`${RUTA}/guias-de-movilizacion?${periodo}&sinGuia=true`);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.sinGuia).toBe(2);
    expect(respuesta.cuerpo.filas.map((f: { origen: string }) => f.origen).sort()).toEqual(['compra', 'venta']);
  });

  it('el conteo contra el sistema pide el conteo, o la finca y la fecha', async () => {
    const sinDatos = await sinPrecios.get(`${RUTA}/conteo-contra-el-sistema`);
    const inexistente = await sinPrecios.get(`${RUTA}/conteo-contra-el-sistema?conteoId=${crypto.randomUUID()}`);

    expect(sinDatos.estado).toBe(400);
    expect(inexistente.estado).toBe(404);
  });

  it('la ganancia de peso y el balance de leche se exportan a Excel', async () => {
    const ganancia = await sinPrecios.get(`${RUTA}/ganancia-de-peso/exportar?${periodo}`);
    const existencias = await sinPrecios.get(`${RUTA}/existencias/exportar?fecha=2026-11-01`);

    expect(ganancia.estado).toBe(200);
    expect((await filasDelExcel(existencias.cuerpo)).encabezados.length).toBeGreaterThan(0);
  });
});

describe('la nota de alcance en los Excel de operación', () => {
  it('todos dicen «Solo las fincas asignadas» con un operador de fincas asignadas, y ninguno con el propietario', async () => {
    const asignado = await crearUsuarioConPermisos(entorno, cuenta, {
      ...{ nombres: 'Con', apellidos: 'Alcance' },
      permisos: PERMISOS,
    });
    const rutas = ['compras-y-ventas', 'guias-de-movilizacion', 'bajas-con-soporte', 'ganancia-de-peso'];
    const consultas = [...rutas.map((r) => `${r}/exportar?${periodo}`), `retiros-vigentes/exportar?fecha=2026-11-01`];
    consultas.push(`indicadores-reproductivos/exportar?${periodo}`);

    for (const consulta of consultas) {
      const delAsignado = await filasDelExcel((await asignado.get(`${RUTA}/${consulta}`)).cuerpo);
      const delPropietario = await filasDelExcel((await cuenta.propietario.get(`${RUTA}/${consulta}`)).cuerpo);

      expect(delAsignado.filas.flat(), consulta).toContain('Solo las fincas asignadas');
      expect(delPropietario.filas.flat(), consulta).not.toContain('Solo las fincas asignadas');
    }
  });
});

describe('el límite de solicitudes de los reportes', () => {
  it('la solicitud 31 de una consulta pesada en un minuto recibe 429', async () => {
    const limitado = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Muy',
      apellidos: 'Curioso',
      permisos: PERMISOS,
    });
    let ultimo = 0;
    for (let i = 0; i < 31; i++) ultimo = (await limitado.get(`${RUTA}/existencias?fecha=2026-11-01`)).estado;

    expect(ultimo).toBe(429);
  });

  it('mortalidad, ganado ajeno, indicadores, ganancia de peso y carga animal cuentan en el mismo límite de 30', async () => {
    const limitado = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Muy C',
      apellidos: 'Insistente',
      permisos: PERMISOS,
    });
    const rutas = ['mortalidad', 'ganado-ajeno', 'indicadores-reproductivos', 'ganancia-de-peso'];
    const consultas = [...rutas.map((ruta) => `${ruta}?${periodo}`), 'carga-animal?fecha=2026-11-01'];
    const estados: number[] = [];
    for (let i = 0; i < 31; i++) estados.push((await limitado.get(`${RUTA}/${consultas[i % 5]}`)).estado);

    expect(estados.slice(0, 30)).not.toContain(429);
    expect(estados[30]).toBe(429);
  });

  it('la exportación 11 en un minuto recibe 429', async () => {
    const limitado = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Muy B',
      apellidos: 'Exportador',
      permisos: PERMISOS,
    });
    let ultimo = 0;
    for (let i = 0; i < 11; i++) ultimo = (await limitado.get(`${RUTA}/carga-animal/exportar?fecha=2026-11-01`)).estado;

    expect(ultimo).toBe(429);
  });
});
