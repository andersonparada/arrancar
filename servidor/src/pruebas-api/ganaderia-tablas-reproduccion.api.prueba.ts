import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let vacaId: string;

/** Inserta como propietario (sin RLS) para probar las reglas de las tablas, no las de la aplicación. */
const insertar = (tabla: string, columnas: Record<string, unknown>) => {
  const nombres = Object.keys(columnas);
  const marcas = nombres.map((_, posicion) => `$${posicion + 1}`).join(', ');
  return comoPropietario(
    `insert into ganaderia.${tabla} (empresa_id, ${nombres.join(', ')}) values ('${cuenta.empresaId}', ${marcas})`,
    Object.values(columnas),
  );
};

const servicio = (cambios: Record<string, unknown> = {}) => ({
  hembra_id: vacaId,
  fecha: '2026-09-05',
  tipo: 'monta_natural',
  ...cambios,
});

const parto = (cambios: Record<string, unknown> = {}) => ({
  madre_id: vacaId,
  fecha: '2026-10-10',
  tipo: 'normal',
  crias_vivas: 1,
  crias_muertas: 0,
  ...cambios,
});

const lactancia = (cambios: Record<string, unknown> = {}) => ({
  hembra_id: vacaId,
  desde: '2026-10-10',
  hasta: null,
  motivo_de_cierre: null,
  ...cambios,
});

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Tablas rep', usuario: 'propietariotabrep', modulos });
  const localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'TRE-1');
  const alta = {
    arete: 'TR-1',
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'leche',
    categoria: 'vaca',
    fechaDeNacimiento: '2022-03-01',
    fechaDeAlta: '2026-09-01',
    localidadId,
    fierroAjeno: 'Fierro X',
  };
  vacaId = (await cuenta.propietario.post('/api/ganaderia/animales', alta)).cuerpo.animal.id as string;
});

describe('las reglas de las tablas de reproducción', () => {
  it('servicios: tipo válido y toro propio o ajeno, no los dos', async () => {
    await expect(insertar('servicios', servicio({ tipo: 'brujeria' }))).rejects.toThrow(/check constraint/);
    await expect(insertar('servicios', servicio({ toro_id: vacaId, toro_externo: 'Otro' }))).rejects.toThrow(
      /check constraint/,
    );
    await expect(insertar('servicios', servicio())).resolves.toEqual([]);
  });

  it('diagnósticos: solo la preñada lleva días de gestación y fecha probable', async () => {
    const base = { hembra_id: vacaId, fecha: '2026-10-05', metodo: 'palpacion' };

    await expect(insertar('diagnosticos', { ...base, resultado: 'vacia', dias_de_gestacion: 30 })).rejects.toThrow(
      /check constraint/,
    );
    await expect(insertar('diagnosticos', { ...base, resultado: 'prenada' })).rejects.toThrow(/check constraint/);
    await expect(insertar('diagnosticos', { ...base, resultado: 'vacia' })).resolves.toEqual([]);
  });

  it('partos: conteos en rango, aborto sin vivas, anulación completa y un parto vigente por día', async () => {
    await expect(insertar('partos', parto({ crias_vivas: 31 }))).rejects.toThrow(/check constraint/);
    await expect(insertar('partos', parto({ tipo: 'aborto', crias_vivas: 1 }))).rejects.toThrow(/check constraint/);
    await expect(insertar('partos', parto({ estado: 'anulado' }))).rejects.toThrow(/check constraint/);
    await insertar('partos', parto());
    await expect(insertar('partos', parto())).rejects.toThrow(/partos_madre_fecha_vigente_unico/);
  });

  it('partos: la aplicación no puede borrarlos', async () => {
    const privilegios = await comoPropietario(
      `select has_table_privilege('arrancar_app', 'ganaderia.partos', 'delete') as puede`,
      [],
    );

    expect(privilegios).toEqual([{ puede: false }]);
  });

  it('lactancias: cierre con fecha y motivo, y sin traslape entre las de una misma hembra', async () => {
    await expect(insertar('lactancias', lactancia({ hasta: '2026-11-01' }))).rejects.toThrow(/check constraint/);
    await expect(
      insertar('lactancias', lactancia({ hasta: '2026-09-01', motivo_de_cierre: 'secado' })),
    ).rejects.toThrow(/check constraint/);
    await insertar('lactancias', lactancia({ hasta: '2026-12-01', motivo_de_cierre: 'secado' }));
    await expect(insertar('lactancias', lactancia({ desde: '2026-11-15' }))).rejects.toThrow(/lactancias_sin_traslape/);
    await expect(insertar('lactancias', lactancia({ desde: '2026-12-02' }))).resolves.toEqual([]);
  });
});
