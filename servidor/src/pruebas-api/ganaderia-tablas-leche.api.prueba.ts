import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let localidadId: string;
let vacaId: string;
let ordenoId: string;

/** Inserta como propietario (sin RLS) para probar las reglas de las tablas, no las de la aplicación. */
const insertar = (tabla: string, columnas: Record<string, unknown>) => {
  const nombres = Object.keys(columnas);
  const marcas = nombres.map((_, posicion) => `$${posicion + 1}`).join(', ');
  return comoPropietario(
    `insert into ganaderia.${tabla} (empresa_id, ${nombres.join(', ')}) values ('${cuenta.empresaId}', ${marcas})`,
    Object.values(columnas),
  );
};

const ordeno = (cambios: Record<string, unknown> = {}) => ({
  localidad_id: localidadId,
  fecha: '2026-10-01',
  turno: 'manana',
  litros_totales: 100,
  litros_entregados: 100,
  ...cambios,
});

const control = (cambios: Record<string, unknown> = {}) => ({
  hembra_id: vacaId,
  fecha: '2026-10-01',
  litros: 12,
  ...cambios,
});

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Tablas leche', usuario: 'propietariotablasleche', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'TLE-1');
  const alta = { arete: 'TLE-V1', especie: 'bovino', sexo: 'hembra', proposito: 'leche', categoria: 'vaca' };
  const datos = { ...alta, fechaDeNacimiento: '2022-03-01', fechaDeAlta: '2026-09-01', localidadId };
  vacaId = (await cuenta.propietario.post('/api/ganaderia/animales', datos)).cuerpo.animal.id as string;
});

describe('las reglas de las tablas de la leche', () => {
  it('ordenos: turno y especie del catálogo, litros positivos, destinos que suman el total', async () => {
    const invalidos = [
      ordeno({ turno: 'noche' }),
      ordeno({ especie: 'porcino' }),
      ordeno({ especie: 'dragon' }),
      ordeno({ litros_totales: 0, litros_entregados: 0 }),
      ordeno({ litros_entregados: 90 }),
      ordeno({ litros_entregados: 110, litros_merma: -10 }),
      ordeno({ hembras_ordenadas: -1 }),
      ordeno({ observaciones: '' }),
    ];

    for (const fila of invalidos) await expect(insertar('ordenos', fila)).rejects.toThrow(/check constraint/);
    await expect(insertar('ordenos', ordeno({ litros_entregados: 90, litros_merma: 10 }))).resolves.toEqual([]);
  });

  it('ordenos: único por finca, día, turno y especie; la leche de otra especie va aparte', async () => {
    const [fila] = await comoPropietario<{ id: string }>(
      `select id from ganaderia.ordenos where localidad_id = $1 and fecha = '2026-10-01'`,
      [localidadId],
    );
    ordenoId = fila!.id;

    await expect(insertar('ordenos', ordeno({ litros_entregados: 90, litros_merma: 10 }))).rejects.toThrow(
      /ordenos_finca_fecha_turno_especie_unico/,
    );
    await expect(insertar('ordenos', ordeno({ especie: 'caprino' }))).resolves.toEqual([]);
  });

  it('entregas_de_leche: litros positivos, comprador con nombre, un ordeño de la misma empresa', async () => {
    const entrega = (cambios: Record<string, unknown> = {}) => ({
      ordeno_id: ordenoId,
      comprador: 'Planta',
      litros: 10,
      ...cambios,
    });
    const invalidas = [
      entrega({ litros: 0 }),
      entrega({ comprador: '' }),
      entrega({ comprador: ' con espacios ' }),
      entrega({ referencia: '' }),
    ];

    for (const fila of invalidas) await expect(insertar('entregas_de_leche', fila)).rejects.toThrow(/check constraint/);
    await expect(insertar('entregas_de_leche', entrega())).resolves.toEqual([]);
    await expect(insertar('entregas_de_leche', entrega({ ordeno_id: randomUUID() }))).rejects.toThrow(/foreign key/);
  });

  it('un ordeño con entregas no se borra a ciegas: la llave lo impide', async () => {
    await expect(comoPropietario('delete from ganaderia.ordenos where id = $1', [ordenoId])).rejects.toThrow(
      /entregas_de_leche_ordeno_fk/,
    );
  });

  it('controles_lecheros: litros positivos, destino del catálogo, un control por hembra y día, una clave por empresa', async () => {
    const clave = randomUUID();
    const invalidos = [
      control({ litros: 0 }),
      control({ destino: 'regalo' }),
      control({ fecha: '2026-10-05', jornada_id: randomUUID() }),
    ];

    await insertar('controles_lecheros', control({ clave_de_captura: clave }));

    await expect(insertar('controles_lecheros', invalidos[0]!)).rejects.toThrow(/check constraint/);
    await expect(insertar('controles_lecheros', invalidos[1]!)).rejects.toThrow(/check constraint/);
    await expect(insertar('controles_lecheros', invalidos[2]!)).rejects.toThrow(/foreign key/);
    await expect(insertar('controles_lecheros', control())).rejects.toThrow(/controles_lecheros_hembra_fecha_unico/);
    await expect(
      insertar('controles_lecheros', control({ fecha: '2026-10-02', clave_de_captura: clave })),
    ).rejects.toThrow(/controles_lecheros_clave_de_captura_unica/);
    await expect(insertar('controles_lecheros', control({ fecha: '2026-10-03' }))).resolves.toEqual([]);
  });

  it('el destino de un control sin decir cuál es, es venta, y retiro_forzado nace apagado', async () => {
    const [fila] = await comoPropietario<{ destino: string; retiro_forzado: boolean }>(
      `select destino, retiro_forzado from ganaderia.controles_lecheros where hembra_id = $1 and fecha = '2026-10-03'`,
      [vacaId],
    );

    expect(fila).toEqual({ destino: 'venta', retiro_forzado: false });
  });
});
