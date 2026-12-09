import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let localidadId: string;

const nuevoAnimal = async (numero: number): Promise<string> => {
  const alta = {
    arete: `GR${numero}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'cria',
    categoria: 'vaca',
    fechaDeNacimiento: '2022-03-01',
    fechaDeAlta: '2026-09-01',
    localidadId,
    fierroAjeno: 'Fierro X',
  };
  return (await cuenta.propietario.post('/api/ganaderia/animales', alta)).cuerpo.animal.id as string;
};

const dia = (i: number) => new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10);

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Grandes', usuario: 'propietariograndes', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'GRA-1');
});

describe('eliminar una jornada con muchos pesajes', () => {
  it('con más de 1,000 pesajes, cada uno deja su auditoría', async () => {
    const datos = { fecha: '2026-10-01', localidadId, actividad: 'pesaje', responsable: 'Don Pedro' };
    const jornadaId = (await cuenta.propietario.post('/api/ganaderia/jornadas', datos)).cuerpo.id as string;
    const animales = await Promise.all(Array.from({ length: 11 }, (_, n) => nuevoAnimal(n)));
    const todos = animales.flatMap((animalId) =>
      Array.from({ length: 92 }, (_, i) => ({ animalId, fecha: dia(i), pesoKg: '412.50', metodo: 'bascula' })),
    );
    for (const parte of [todos.slice(0, 506), todos.slice(506)]) {
      const serie = await cuenta.propietario.post('/api/ganaderia/pesajes/serie', { jornadaId, pesajes: parte });
      expect(serie.estado).toBe(201);
    }
    const filas = await comoPropietario('select id from ganaderia.pesajes where jornada_id = $1', [jornadaId]);
    const ids = filas.map((f) => String(f.id));
    expect(ids).toHaveLength(1012);

    expect((await cuenta.propietario.delete(`/api/ganaderia/jornadas/${jornadaId}`)).estado).toBe(204);

    const rastro = await comoPropietario(
      "select 1 from core.auditoria where recurso = 'ganaderia.pesajes' and accion = 'eliminar' and registro_id = any($1::text[])",
      [ids],
    );
    expect(rastro).toHaveLength(1012);
  }, 120_000);
});
