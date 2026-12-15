import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const BAJAS = '/api/ganaderia/bajas';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let finca: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Bajas pendientes',
    usuario: 'propietariopendientes',
    modulos: ['terceros', 'parcelas', 'ganaderia'],
  });
  finca = await crearLocalidadDePrueba(cuenta.propietario, 'PEN-1');
});

describe('bajas sin soporte de Pendientes', () => {
  it('encuentra la muerte sin acta aunque después haya más de 500 bajas de otros tipos', async () => {
    const lote = await cuenta.propietario.post('/api/ganaderia/lotes', {
      codigo: 'PEN-L',
      nombre: 'Lote de pendientes',
      localidadId: finca,
      especie: 'bovino',
      finalidad: 'levante',
      fechaDeInicio: '2026-01-15',
    });
    const animal = await cuenta.propietario.post('/api/ganaderia/animales', {
      arete: 'PEN1',
      especie: 'bovino',
      sexo: 'hembra',
      proposito: 'cria',
      categoria: 'vaca',
      fechaDeNacimiento: '2025-03-01',
      fechaDeAlta: '2026-02-01',
      localidadId: finca,
      fierroAjeno: 'Fierro X',
    });
    const muerte = await cuenta.propietario.post(BAJAS, {
      animalId: animal.cuerpo.animal.id,
      fecha: '2026-03-01',
      tipo: 'muerte',
      causa: 'enfermedad',
    });
    expect(muerte.estado).toBe(201);
    await comoPropietario(
      `insert into ganaderia.bajas (empresa_id, lote_id, cabezas, categoria, fecha, tipo)
       select empresa_id, $1::uuid, 1, 'vaca', '2026-06-01', 'consumo_interno'
       from ganaderia.bajas, generate_series(1, 501) where id = $2`,
      [lote.cuerpo.id, muerte.cuerpo.baja.id],
    );

    const lista = await cuenta.propietario.get(`${BAJAS}?estado=vigente&sinSoporte=true`);

    expect(lista.estado).toBe(200);
    expect((lista.cuerpo as Array<{ id: string }>).map((baja) => baja.id)).toEqual([muerte.cuerpo.baja.id]);
  });
});
