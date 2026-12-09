import { sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionSegura } from '../modulos/core/compartido/pruebas/en-transaccion-segura.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const ANIMALES = '/api/ganaderia/animales';
const SERVICIOS = '/api/ganaderia/servicios';
const DIAGNOSTICOS = '/api/ganaderia/diagnosticos';
const PARTOS = '/api/ganaderia/partos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let encargado: ClienteApi;
let contexto: { empresaId: string; cuentaId: string; usuarioId: string; recursosAlcanceTotal: string[] };
let fincaPropia: string;
let fincaAjena: string;
let vacaPropia: string;
let vacaAjena: string;
let contador = 0;

const alta = (localidadId: string) => ({
  arete: `AR${++contador}`,
  especie: 'bovino',
  sexo: 'hembra',
  proposito: 'leche',
  categoria: 'vaca',
  fechaDeNacimiento: '2022-03-01',
  fechaDeAlta: '2026-09-01',
  localidadId,
  fierroAjeno: 'Fierro X',
});

const nuevaVaca = async (localidadId: string): Promise<string> =>
  (await cuenta.propietario.post(ANIMALES, alta(localidadId))).cuerpo.animal.id as string;

const sembrar = async (vacaId: string): Promise<void> => {
  await cuenta.propietario.post(SERVICIOS, {
    hembraId: vacaId,
    fecha: '2026-09-05',
    tipo: 'monta_natural',
    toroExterno: 'Toro',
  });
  const diagnostico = { hembraId: vacaId, fecha: '2026-10-05', metodo: 'palpacion', resultado: 'vacia' };
  await cuenta.propietario.post(DIAGNOSTICOS, diagnostico);
  const parto = {
    madreId: vacaId,
    fecha: '2026-10-10',
    tipo: 'normal',
    crias: [{ sexo: 'hembra', arete: `CR${++contador}` }],
  };
  await cuenta.propietario.post(PARTOS, parto);
};

const rechazo = async (promesa: Promise<unknown>): Promise<string> => {
  try {
    await promesa;
  } catch (error) {
    return ((error as { cause?: Error }).cause ?? (error as Error)).message;
  }
  return 'no se rechazó';
};

const comoEncargado = <T>(consulta: (ejecutar: (texto: string) => Promise<unknown[]>) => Promise<T>) =>
  enTransaccionSegura(contexto, (tx) => consulta(async (texto) => (await tx.execute(sql.raw(texto))).rows));

const TABLAS = [
  { tabla: 'servicios', columna: 'hembra_id', valores: `(tipo, fecha)`, datos: `'monta_natural', '2030-01-01'` },
  {
    tabla: 'diagnosticos',
    columna: 'hembra_id',
    valores: `(metodo, resultado, fecha)`,
    datos: `'palpacion', 'vacia', '2030-01-01'`,
  },
  {
    tabla: 'partos',
    columna: 'madre_id',
    valores: `(tipo, crias_vivas, crias_muertas, fecha)`,
    datos: `'normal', 1, 0, '2030-01-01'`,
  },
  { tabla: 'lactancias', columna: 'hembra_id', valores: `(desde)`, datos: `'2030-01-01'` },
];

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'AisRep', usuario: 'propietarioaisrep', modulos });
  const permisos = [
    'ganaderia.animales.ver',
    'ganaderia.reproduccion.ver',
    'ganaderia.reproduccion.crear',
    'ganaderia.reproduccion.anular',
    'empresas.localidades.ver',
    'empresas.localidades.crear',
    'empresas.tipos-de-localidad.ver',
  ];
  encargado = await crearUsuarioConPermisos(entorno, cuenta, { nombres: 'Enc', apellidos: 'Reproductor', permisos });
  const usuarioId = (await encargado.get('/api/sesion')).cuerpo.usuario.id as string;
  contexto = { empresaId: cuenta.empresaId, cuentaId: cuenta.cuentaId, usuarioId, recursosAlcanceTotal: [] };
  fincaPropia = await crearLocalidadDePrueba(encargado, 'AR-1');
  fincaAjena = await crearLocalidadDePrueba(cuenta.propietario, 'AR-2');
  vacaPropia = await nuevaVaca(fincaPropia);
  vacaAjena = await nuevaVaca(fincaAjena);
  await sembrar(vacaPropia);
  await sembrar(vacaAjena);
});

describe.each(TABLAS)('aislamiento por finca en $tabla', ({ tabla, columna, valores, datos }) => {
  it('lee solo las filas de la hembra de su finca', async () => {
    await comoEncargado(async (ejecutar) => {
      expect(await ejecutar(`select 1 from ganaderia.${tabla} where ${columna} = '${vacaAjena}'`)).toHaveLength(0);
      expect(await ejecutar(`select 1 from ganaderia.${tabla} where ${columna} = '${vacaPropia}'`)).not.toHaveLength(0);
    });
  });

  it('no cambia las filas de la hembra de otra finca', async () => {
    const cambiadas = await comoEncargado((ejecutar) =>
      ejecutar(
        `update ganaderia.${tabla} set actualizado_por = actualizado_por where ${columna} = '${vacaAjena}' returning id`,
      ),
    );
    expect(cambiadas).toHaveLength(0);
  });

  it('no inserta con la hembra de otra finca', async () => {
    const campos = valores.replace('(', `(empresa_id, ${columna}, `);
    const insertar = `insert into ganaderia.${tabla} ${campos} values ('${cuenta.empresaId}', '${vacaAjena}', ${datos})`;
    expect(await rechazo(comoEncargado((ejecutar) => ejecutar(insertar)))).toMatch(/row-level security/);
  });
});

describe('la API de reproducción respeta la finca del encargado', () => {
  it('no ve ni lista los eventos de la hembra de otra finca', async () => {
    const reproduccion = await encargado.get(`${ANIMALES}/${vacaAjena}/reproduccion`);
    const servicios = await encargado.get(`${SERVICIOS}?hembraId=${vacaAjena}`);
    const partos = await encargado.get(`${PARTOS}?madreId=${vacaAjena}`);

    expect(reproduccion.estado).toBe(404);
    expect(servicios.cuerpo).toEqual([]);
    expect(partos.cuerpo).toEqual([]);
  });

  it('no registra servicios, diagnósticos ni partos en la hembra de otra finca', async () => {
    const servicio = { hembraId: vacaAjena, fecha: '2026-11-05', tipo: 'monta_natural', toroExterno: 'Toro' };
    const diagnostico = { hembraId: vacaAjena, fecha: '2026-11-06', metodo: 'palpacion', resultado: 'vacia' };
    const parto = {
      madreId: vacaAjena,
      fecha: '2026-11-07',
      tipo: 'normal',
      crias: [{ sexo: 'macho', arete: 'ZZ-1' }],
    };

    expect((await encargado.post(SERVICIOS, servicio)).estado).toBe(404);
    expect((await encargado.post(DIAGNOSTICOS, diagnostico)).estado).toBe(404);
    expect((await encargado.post(PARTOS, parto)).estado).toBe(404);
  });
});

describe('anular un parto con una cría que ya no se ve', () => {
  it('se rechaza y el parto, la cría y la lactancia quedan como estaban', async () => {
    const vacaId = await nuevaVaca(fincaPropia);
    const nuevo = { madreId: vacaId, fecha: '2026-10-10', tipo: 'normal', crias: [{ sexo: 'macho', arete: 'MOV-1' }] };
    const nacido = await encargado.post(PARTOS, nuevo);
    const partoId = nacido.cuerpo.parto.id as string;
    const criaId = nacido.cuerpo.crias[0].id as string;
    const traslado = { fecha: '2026-11-01', animalIds: [criaId], localidadDeDestinoId: fincaAjena };
    expect((await cuenta.propietario.post('/api/ganaderia/traslados', traslado)).estado).toBe(201);

    const anulado = await encargado.post(`${PARTOS}/${partoId}/anulacion`, { motivo: 'Vaca equivocada' });

    expect(anulado.estado).toBe(422);
    expect(anulado.cuerpo.error.codigo).toBe('crias_del_parto_no_visibles');
    expect((await cuenta.propietario.get(`${PARTOS}/${partoId}`)).cuerpo.estado).toBe('vigente');
    expect((await cuenta.propietario.get(`${ANIMALES}/${criaId}`)).estado).toBe(200);
  });
});
