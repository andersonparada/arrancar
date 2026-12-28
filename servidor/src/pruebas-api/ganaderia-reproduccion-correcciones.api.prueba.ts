import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const PARTOS = '/api/ganaderia/partos';
const ANIMALES = '/api/ganaderia/animales';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let localidadId: string;
let contador = 0;

const nuevaVaca = async (): Promise<string> => {
  const creado = await cuenta.propietario.post(ANIMALES, {
    arete: `CO${++contador}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'leche',
    categoria: 'vaca',
    fechaDeNacimiento: '2022-03-01',
    fechaDeAlta: '2026-09-01',
    localidadId,
    fierroAjeno: 'Fierro X',
  });
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
};

const parto = (madreId: string, cambios: Record<string, unknown> = {}) => ({
  madreId,
  fecha: '2026-10-10',
  tipo: 'normal',
  crias: [{ sexo: 'hembra', arete: `CC${++contador}` }],
  ...cambios,
});

const reproduccionDe = async (animalId: string) =>
  (await cuenta.propietario.get(`${ANIMALES}/${animalId}/reproduccion`)).cuerpo;

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Correcciones', usuario: 'propietariocorrec', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'COR-1');
});

describe('el parto con clave de captura por API', () => {
  it('el reintento devuelve el parto con sus crías (200) y otro contenido con la misma clave es un conflicto', async () => {
    const vacaId = await nuevaVaca();
    const cuerpo = parto(vacaId, { claveDeCaptura: crypto.randomUUID() });

    const primero = await cuenta.propietario.post(PARTOS, cuerpo);
    const reintento = await cuenta.propietario.post(PARTOS, cuerpo);
    const distinto = await cuenta.propietario.post(PARTOS, { ...cuerpo, fecha: '2026-10-11' });

    expect(primero.estado).toBe(201);
    expect(reintento.estado).toBe(200);
    expect(reintento.cuerpo).toMatchObject({ repetido: true, parto: { id: primero.cuerpo.parto.id } });
    expect(reintento.cuerpo.crias).toEqual(primero.cuerpo.crias);
    expect(distinto.cuerpo.error.codigo).toBe('clave_de_captura_reutilizada');
    expect((await cuenta.propietario.get(`${PARTOS}?madreId=${vacaId}`)).cuerpo).toHaveLength(1);
  });
});

describe('anular un parto por API (consecuencias)', () => {
  it('reabre la lactancia que el parto había cerrado y los eventos de las crías llevan el partoId', async () => {
    const vacaId = await nuevaVaca();
    await cuenta.propietario.post(PARTOS, parto(vacaId, { fecha: '2026-09-05' }));
    const segundo = await cuenta.propietario.post(PARTOS, parto(vacaId, { fecha: '2026-10-10' }));
    const partoId = segundo.cuerpo.parto.id as string;

    await cuenta.propietario.post(`${PARTOS}/${partoId}/anulacion`, { motivo: 'Vaca equivocada' });

    expect((await reproduccionDe(vacaId)).lactanciaVigente).toMatchObject({ desde: '2026-09-05', hasta: null });
    const eventos = await comoPropietario(
      `select nombre from core.registro_de_eventos where datos->>'partoId' = $1 order by numero`,
      [partoId],
    );
    expect(eventos.map((e) => e.nombre)).toEqual(['ganaderia.animales_dados_de_alta', 'ganaderia.alta_anulada']);
  });
});

describe('la ficha reproductiva por API', () => {
  it('la fecha probable de un diagnóstico anterior al último parto ya no se muestra', async () => {
    const vacaId = await nuevaVaca();
    const dx = await cuenta.propietario.post('/api/ganaderia/diagnosticos', {
      hembraId: vacaId,
      fecha: '2026-09-02',
      metodo: 'palpacion',
      resultado: 'prenada',
      diasDeGestacion: 30,
    });
    expect(dx.estado).toBe(201);
    await cuenta.propietario.post(PARTOS, parto(vacaId, { fecha: '2026-10-10' }));
    await cuenta.propietario.post(`${ANIMALES}/${vacaId}/secado`, { fecha: '2026-10-20' });

    const ficha = await reproduccionDe(vacaId);

    expect(ficha).toMatchObject({ estado: 'seca', fechaProbableDeParto: null });
  });
});

describe('dos diagnósticos del mismo día', () => {
  it('manda el anotado de último en la fecha probable de parto', async () => {
    const vacaId = await nuevaVaca();
    const base = { hembraId: vacaId, fecha: '2026-10-05', metodo: 'palpacion', resultado: 'prenada' };
    const fechas: string[] = [];
    for (const diasDeGestacion of [45, 30, 60, 35]) {
      const nuevo = await cuenta.propietario.post('/api/ganaderia/diagnosticos', { ...base, diasDeGestacion });
      const { fechaProbableDeParto } = await reproduccionDe(vacaId);
      expect(fechaProbableDeParto).toBe(nuevo.cuerpo.diagnostico.fechaProbableDeParto);
      fechas.push(fechaProbableDeParto);
    }

    expect(new Set(fechas).size).toBe(4);
  });
});
