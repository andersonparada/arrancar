import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS as RUTA,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { BASE_DE_CULTIVOS } from './cultivos.soporte.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
let escenario: EscenarioDeSiembras;
let ajeno: EscenarioDeSiembras;
let encargado: ClienteApi;
let soloLectura: ClienteApi;
let escenarioDelEncargado: EscenarioDeSiembras;
let cicloDelPropietario: string;
let cicloDelEncargado: string;
let contador = 0;

const permisosDeCiclos = ['ver', 'crear', 'editar', 'anular', 'importar', 'exportar'].map(
  (a) => `cultivos.ciclos.${a}`,
);

async function crearCicloDe(escena: EscenarioDeSiembras, usuario: ClienteApi): Promise<string> {
  const parcelaId = await crearParcelaSembrable(escena, { codigo: `AL-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await usuario.post(RUTA, cuerpoDeCiclo(escena, parcelaId, { codigo: `ALC-${contador}` }));
  expect(creado.estado).toBe(201);
  return creado.cuerpo.id as string;
}

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietarioalcance');
  ajeno = await armarEscenarioDeSiembras(entorno, 'propietarioajenociclos');
  encargado = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
    nombres: 'Encargado',
    apellidos: 'Deciclos',
    permisos: [
      ...permisosDeCiclos,
      'cultivos.cultivos.editar',
      'cultivos.costos.ver',
      'cultivos.cultivos.ver',
      'empresas.localidades.ver',
      'empresas.localidades.crear',
      'empresas.tipos-de-localidad.ver',
      'parcelas.tipos-de-parcela.ver',
      'parcelas.parcelas.ver',
      'parcelas.parcelas.crear',
      'parcelas.mediciones.crear',
      'parcelas.usos.crear',
    ],
  });
  soloLectura = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
    nombres: 'Solo',
    apellidos: 'Lectura',
    permisos: ['cultivos.ciclos.ver'],
  });
  const suLocalidad = await crearLocalidadDePrueba(encargado, 'ENC-C1');
  escenarioDelEncargado = {
    ...escenario,
    cuenta: { ...escenario.cuenta, propietario: encargado },
    localidadId: suLocalidad,
  };
  cicloDelPropietario = await crearCicloDe(escenario, escenario.cuenta.propietario);
  cicloDelEncargado = await crearCicloDe(escenarioDelEncargado, encargado);
});

describe('ciclos con alcance por localidad', () => {
  it('quien no ve la localidad no encuentra el ciclo: lista, ficha y presupuesto', async () => {
    const lista = (await encargado.get(RUTA)).cuerpo as Array<{ id: string }>;
    const ficha = await encargado.get(`${RUTA}/${cicloDelPropietario}`);
    const presupuesto = await encargado.get(`${RUTA}/${cicloDelPropietario}/presupuesto`);

    expect(lista.map((c) => c.id)).toEqual([cicloDelEncargado]);
    expect([ficha.estado, presupuesto.estado]).toEqual([404, 404]);
  });

  it('no deja crear, editar, sembrar ni anular en una localidad que no ve', async () => {
    const parcelaId = await crearParcelaSembrable(escenario, { codigo: `AL-${(contador += 1)}`, uso: 'cultivo_anual' });

    const crear = await encargado.post(RUTA, cuerpoDeCiclo(escenario, parcelaId, { codigo: 'AJENO-1' }));
    const editar = await encargado.put(`${RUTA}/${cicloDelPropietario}`, cuerpoDeCiclo(escenario, parcelaId));
    const sembrar = await encargado.post(`${RUTA}/${cicloDelPropietario}/siembra`, { fecha: '2026-06-01' });
    const anular = await encargado.post(`${RUTA}/${cicloDelPropietario}/anular`, { motivo: 'Prueba' });

    expect([crear.estado, editar.estado, sembrar.estado, anular.estado]).toEqual([404, 404, 404, 404]);
  });

  it('no copia el presupuesto desde un ciclo que no ve', async () => {
    const copia = await encargado.post(`${RUTA}/${cicloDelEncargado}/presupuesto/copiar`, {
      desdeCicloId: cicloDelPropietario,
    });

    expect(copia.estado).toBe(404);
  });
});

describe('ciclos entre empresas y por permiso', () => {
  it('otra cuenta no ve el ciclo ni lo encuentra por id', async () => {
    const lista = (await ajeno.cuenta.propietario.get(RUTA)).cuerpo as Array<{ id: string }>;
    const ficha = await ajeno.cuenta.propietario.get(`${RUTA}/${cicloDelPropietario}`);

    expect(lista.map((c) => c.id)).not.toContain(cicloDelPropietario);
    expect(ficha.estado).toBe(404);
  });

  it('cada acción exige su permiso: con solo ver no crea, edita, anula ni importa', async () => {
    const parcelaId = await crearParcelaSembrable(escenario, { codigo: `AL-${(contador += 1)}`, uso: 'cultivo_anual' });
    const importar = await soloLectura.subirImagen('POST', `${RUTA}/importar?ensayo=true`, {
      nombreArchivo: 'ciclos.xlsx',
      tipoMime: TIPO_XLSX,
      contenido: Buffer.from('x'),
    });

    const respuestas = [
      await soloLectura.post(RUTA, cuerpoDeCiclo(escenario, parcelaId, { codigo: 'SIN-PERMISO' })),
      await soloLectura.put(`${RUTA}/${cicloDelPropietario}`, cuerpoDeCiclo(escenario, parcelaId)),
      await soloLectura.post(`${RUTA}/${cicloDelPropietario}/siembra`, { fecha: '2026-06-01' }),
      await soloLectura.post(`${RUTA}/${cicloDelPropietario}/anular`, { motivo: 'Prueba' }),
      importar,
    ];

    expect(respuestas.map((r) => r.estado)).toEqual([403, 403, 403, 403, 403]);
  });
});

describe('cultivo en uso en una localidad que el operador no ve', () => {
  it('quien no ve la localidad no cambia la clase del cultivo con ciclos ahí', async () => {
    const cultivo = await escenario.cuenta.propietario.post(`${BASE_DE_CULTIVOS}/cultivos`, {
      nombre: 'Ayote',
      clase: 'anual',
      activo: true,
    });
    const parcelaId = await crearParcelaSembrable(escenario, { codigo: `AL-${(contador += 1)}`, uso: 'cultivo_anual' });
    await escenario.cuenta.propietario.post(
      RUTA,
      cuerpoDeCiclo(escenario, parcelaId, { codigo: 'AYOTE-1', cultivoId: cultivo.cuerpo.id }),
    );

    const cambio = await encargado.put(`${BASE_DE_CULTIVOS}/cultivos/${cultivo.cuerpo.id}`, {
      nombre: 'Ayote',
      clase: 'permanente',
      tratamientoDeSiembra: 'plantacion',
      activo: true,
    });

    expect(cambio.estado).toBe(422);
    expect(cambio.cuerpo.error.codigo).toBe('clase_de_cultivo_en_uso');
  });
});
