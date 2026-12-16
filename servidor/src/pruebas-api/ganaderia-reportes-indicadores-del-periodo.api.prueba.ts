import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_REPORTES as RUTA, filasDelExcel, nuevoAnimalDeReporte } from './ganaderia-reportes.soporte.js';

const entorno = usarEntornoApi();
const PERIODO = 'desde=2026-01-01&hasta=2026-12-31';
const LOTES = '/api/ganaderia/lotes';
let cuenta: CuentaDePrueba;
let encargadoDeA: ClienteApi;
let fincaA: string;
let fincaB: string;
let contador = 0;

const parir = async (madreId: string, fecha: string) => {
  const parto = await cuenta.propietario.post('/api/ganaderia/partos', {
    ...{ madreId, fecha, tipo: 'normal' },
    crias: [{ sexo: 'hembra', arete: `CRIA-PER-${++contador}` }],
  });
  expect(parto.estado).toBe(201);
};

const indicadores = async (cliente: ClienteApi, filtro = '') => {
  const respuesta = await cliente.get(`${RUTA}/indicadores-reproductivos?${PERIODO}${filtro}`);
  expect(respuesta.estado).toBe(200);
  return respuesta.cuerpo;
};

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'IndPeriodo', usuario: 'propietarioindperiodo', modulos });
  encargadoDeA = await crearUsuarioConPermisos(entorno, cuenta, {
    ...{ nombres: 'Encargado', apellidos: 'Periodo' },
    permisos: [
      ...['ganaderia.reportes.ver', 'ganaderia.reportes.exportar', 'ganaderia.animales.ver'],
      ...['empresas.localidades.ver', 'empresas.localidades.crear', 'empresas.tipos-de-localidad.ver'],
    ],
  });
  fincaA = await crearLocalidadDePrueba(encargadoDeA, 'IP-A');
  fincaB = await crearLocalidadDePrueba(cuenta.propietario, 'IP-B');
});

describe('indicadores del período: vacas con historia anterior y alcance limitado', () => {
  beforeAll(async () => {
    const vaca = await nuevoAnimalDeReporte(cuenta, fincaA, { fechaDeAlta: '2026-01-01' });
    const traslado = { fecha: '2026-02-01', animalIds: [vaca], localidadDeDestinoId: fincaB };
    expect((await cuenta.propietario.post('/api/ganaderia/traslados', traslado)).estado).toBe(201);
    await parir(vaca, '2026-03-01');
    const antigua = await nuevoAnimalDeReporte(cuenta, fincaB, { fechaDeAlta: '2025-01-10' });
    await parir(antigua, '2025-03-01');
    await parir(antigua, '2026-05-01');
  });

  it('el intervalo es el que cierra un parto del período y la edad al primer parto, solo de los primeros partos del período', async () => {
    const { porEspecie, topes } = await indicadores(cuenta.propietario);

    expect(topes).toEqual({ diasMaximosDeIntervalo: 1095, diasMaximosAbiertos: 730, diasDeAlerta: 150 });
    expect(porEspecie[0]).toMatchObject({
      ...{ intervaloEntrePartosDias: 426, hembrasConIntervalo: 1, intervalosAtipicos: 0 },
      ...{ edadAlPrimerPartoMeses: 48, hembrasConEdadAlPrimerParto: 1 },
    });
  });

  it('las vacías con más de X días se cuentan en la finca donde están al cierre', async () => {
    const empresa = await indicadores(cuenta.propietario);
    const enB = await indicadores(cuenta.propietario, `&localidadId=${fincaB}`);
    const enA = await indicadores(cuenta.propietario, `&localidadId=${fincaA}`);

    expect(empresa.porEspecie[0].vacasVaciasEnAlerta).toBe(2);
    expect(enB.porEspecie[0].vacasVaciasEnAlerta).toBe(2);
    expect(enA.porEspecie[0].vacasVaciasEnAlerta).toBe(0);
  });

  it('el operador que solo ve la finca A, con una vaca que pasó 1 mes en A y 11 en B, tiene 1 hembra trasladada', async () => {
    const reporte = await indicadores(encargadoDeA);

    expect(reporte.soloFincasAsignadas).toBe(true);
    expect(reporte.hembrasTrasladadas).toBe(1);
    expect((await indicadores(cuenta.propietario)).hembrasTrasladadas).toBe(0);
  });
});

describe('el Excel de indicadores dice lo que quitó del promedio y con qué tope', () => {
  const excel = async (cliente: ClienteApi) => {
    const respuesta = await cliente.get(`${RUTA}/indicadores-reproductivos/exportar?${PERIODO}`);
    expect(respuesta.estado).toBe(200);
    return (await filasDelExcel(respuesta.cuerpo)).filas.map((fila) => fila[0] ?? '');
  };
  const fijarTope = (clave: string, valor: number) =>
    entorno.soporte.put(`/api/configuracion/ganaderia.indicadores.${clave}`, { nivel: 'empresa', valor });

  afterAll(async () => {
    for (const clave of ['dias_maximos_de_intervalo', 'dias_maximos_abiertos', 'dias_abiertos_alerta'])
      await entorno.soporte.delete(`/api/configuracion/ganaderia.indicadores.${clave}?nivel=empresa`);
  });

  it('trae las notas con su N, los topes de omisión, las trasladadas y el alcance', async () => {
    const notas = await excel(encargadoDeA);

    expect(notas.some((n) => n.includes('Intervalos atípicos (más de 1095 d): 0, fuera del promedio'))).toBe(true);
    expect(notas.some((n) => n.includes('Días abiertos atípicos (más de 730 d): 0, fuera del promedio'))).toBe(true);
    expect(notas.some((n) => n.includes('Vacas vacías con más de 150 días al cierre: 0'))).toBe(true);
    expect(notas).toContain('Hubo 1 hembras trasladadas entre fincas en el período');
    expect(notas).toContain('Solo las fincas asignadas');
  });

  it('rotula los vientres como el promedio del período y las hembras que pasaron por él, no como existencia al cierre', async () => {
    const respuesta = await encargadoDeA.get(`${RUTA}/indicadores-reproductivos/exportar?${PERIODO}`);
    const { encabezados } = await filasDelExcel(respuesta.cuerpo);

    expect(encabezados).toContain('Vientres promedio del período (base de la natalidad)');
    expect(encabezados).toContain('Hembras de vientre que pasaron por el período');
    expect(encabezados.some((e) => /cierre/i.test(e))).toBe(false);
  });

  it('usa el tope configurado de la empresa y cuenta lo que lo pasa', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
    expect((await fijarTope('dias_maximos_de_intervalo', 400)).estado).toBe(204);
    expect((await fijarTope('dias_abiertos_alerta', 60)).estado).toBe(204);
    const notas = await excel(cuenta.propietario);

    expect(notas.some((n) => n.includes('Intervalos atípicos (más de 400 d): 1, fuera del promedio'))).toBe(true);
    expect(notas.some((n) => /Vacas vacías con más de 60 días al cierre: [1-9]/.test(n))).toBe(true);
    expect(notas).not.toContain('Solo las fincas asignadas');
    expect(notas.some((n) => n.includes('trasladadas'))).toBe(false);
  });
});

describe('ganancia de peso por el lote y la categoría que tenía el animal al pesarse', () => {
  let loteUno: string;
  let loteDos: string;

  const nuevoLote = async (): Promise<string> => {
    const n = ++contador;
    const cuerpo = { codigo: `IP${n}`, nombre: `Lote IP${n}`, localidadId: fincaB, especie: 'bovino' };
    const creado = await cuenta.propietario.post(LOTES, {
      ...cuerpo,
      finalidad: 'levante',
      fechaDeInicio: '2026-02-01',
    });
    expect(creado.estado).toBe(201);
    return creado.cuerpo.id as string;
  };

  beforeAll(async () => {
    const animal = await nuevoAnimalDeReporte(cuenta, fincaB, { categoria: 'novilla', fechaDeAlta: '2026-02-01' });
    [loteUno, loteDos] = [await nuevoLote(), await nuevoLote()];
    await cuenta.propietario.post(`${LOTES}/${loteUno}/animales`, { animalIds: [animal], fecha: '2026-02-10' });
    await cuenta.propietario.post(`${LOTES}/${loteUno}/animales/salidas`, { animalIds: [animal], fecha: '2026-03-31' });
    await cuenta.propietario.post(`${LOTES}/${loteDos}/animales`, { animalIds: [animal], fecha: '2026-04-01' });
    const reclasificacion = { categoria: 'vaca', proposito: 'cria', fecha: '2026-04-15' };
    expect(
      (await cuenta.propietario.post(`/api/ganaderia/animales/${animal}/reclasificaciones`, reclasificacion)).estado,
    ).toBe(200);
    for (const [fecha, pesoKg] of [
      ['2026-03-01', '300'],
      ['2026-05-01', '330'],
    ])
      expect(
        (
          await cuenta.propietario.post('/api/ganaderia/pesajes', {
            animalId: animal,
            fecha,
            pesoKg,
            metodo: 'bascula',
          })
        ).estado,
      ).toBe(201);
  });

  const ganancia = async (filtro: string) => {
    const respuesta = await cuenta.propietario.get(`${RUTA}/ganancia-de-peso?${PERIODO}${filtro}`);
    expect(respuesta.estado).toBe(200);
    return respuesta.cuerpo;
  };

  it('cada pesaje sale en el lote que tenía ese día, no en el de hoy', async () => {
    const delUno = await ganancia(`&loteId=${loteUno}`);
    const delDos = await ganancia(`&loteId=${loteDos}`);

    expect(delUno.animales).toHaveLength(1);
    expect(delUno.animales[0]).toMatchObject({ pesajes: 1, pesoInicialKg: 300, categoria: 'novilla' });
    expect(delDos.animales[0]).toMatchObject({ pesajes: 1, pesoInicialKg: 330, categoria: 'vaca' });
    expect(delDos.soloFincasAsignadas).toBe(false);
  });

  it('la categoría también es la de la fecha del pesaje', async () => {
    expect((await ganancia('&categoria=novilla')).animales[0]).toMatchObject({ pesajes: 1, pesoInicialKg: 300 });
    expect((await ganancia('&categoria=vaca')).animales[0]).toMatchObject({ pesajes: 1, pesoInicialKg: 330 });
  });
});
