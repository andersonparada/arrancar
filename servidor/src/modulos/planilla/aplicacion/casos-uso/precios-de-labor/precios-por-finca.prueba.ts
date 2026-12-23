import { beforeEach, describe, expect, it } from 'vitest';
import { escenarioDeLabores, finca } from '../../../pruebas/dobles-de-labores.js';
import type { SolicitudDeForma, SolicitudDePrecio } from '../../dto/labor.dto.js';
import { InactivarForma } from '../labores/cambiar-estado-de-forma.js';
import { CrearForma } from '../labores/crear-forma.js';
import { CrearLabor } from '../labores/crear-labor.js';
import { AgregarPrecioDeLabor } from './agregar-precio.js';
import { AnularPrecioDeLabor } from './anular-precio.js';
import { ListarPreciosQueNoAlcanzan } from './listar-precios-que-no-alcanzan.js';

const operador = {
  empresaId: '00000000-0000-4000-8000-000000000001',
  usuarioId: '00000000-0000-4000-8000-000000000002',
  cuentaId: '00000000-0000-4000-8000-000000000003',
  esSuperacceso: false,
};
const vista = { verPrecios: true };
const HOY = '2026-12-23';
let mundo: ReturnType<typeof escenarioDeLabores>;
let laborId: string;

const forma = (cambios: Partial<SolicitudDeForma>): SolicitudDeForma => ({
  variante: null,
  forma: 'destajo',
  unidad: 'caja',
  medida: null,
  usaJornalDeLaPersona: null,
  seSumaAlDia: false,
  cantidadPropuesta: 'por_persona',
  m2PorUnidad: null,
  conceptoId: null,
  predeterminada: false,
  ...cambios,
});

async function crearForma(cambios: Partial<SolicitudDeForma> = {}): Promise<string> {
  const labor = await new CrearForma(mundo.dependencias).ejecutar(operador, {
    laborId,
    solicitud: forma(cambios),
    vista,
  });
  return labor.formas.find((f) => f.variante === (cambios.variante ?? null))!.id;
}

const poner = (formaDeLaborId: string, cambios: Partial<SolicitudDePrecio> = {}) =>
  new AgregarPrecioDeLabor(mundo.dependencias).ejecutar(operador, {
    formaDeLaborId,
    localidadId: null,
    precio: '12',
    vigenteDesde: HOY,
    motivo: null,
    acuerdoFirmadoEn: null,
    ...cambios,
  });

/** La forma vieja, con esos precios e inactiva, y la nueva que la sustituye. */
async function sustituir(...precios: Partial<SolicitudDePrecio>[]): Promise<string> {
  const vieja = await crearForma({ variante: 'vieja' });
  for (const cambios of precios) await poner(vieja, cambios);
  await new InactivarForma(mundo.dependencias).ejecutar(operador, { laborId, formaId: vieja, vista });
  return crearForma({ variante: 'nueva' });
}

beforeEach(async () => {
  mundo = escenarioDeLabores();
  mundo.escenario.localidades = [finca('norte', 'Norte'), finca('sur', 'Sur')];
  const datos = { nombre: 'Corte', destinoDelCosto: null, actividad: null };
  const solicitud = { ...datos, construccionOMejora: false, peligrosa: false };
  laborId = (await new CrearLabor(mundo.dependencias).ejecutar(operador, solicitud, vista)).id;
});

describe('qué es bajar, con varias fincas', () => {
  it('un precio de finca menor que el general es rebaja', async () => {
    const id = await crearForma();
    await poner(id);
    await expect(poner(id, { localidadId: 'sur', precio: '8' })).rejects.toThrow('motivo');
  });

  it('el precio puesto en una finca no quita la comparación de las demás con la forma inactivada', async () => {
    const nueva = await sustituir({ precio: '12' });
    await poner(nueva, { localidadId: 'norte' });

    await expect(poner(nueva, { localidadId: 'sur', precio: '8' })).rejects.toThrow('motivo');
    await expect(poner(nueva, { localidadId: 'sur', precio: '8', vigenteDesde: '2026-12-01' })).rejects.toThrow('hoy');
  });

  it('un precio alto para muy después no quita la comparación desde hoy', async () => {
    const nueva = await sustituir({ precio: '12' });
    await poner(nueva, { precio: '15', vigenteDesde: '2027-06-01' });

    await expect(poner(nueva, { precio: '8' })).rejects.toThrow('motivo');
  });

  it('el general de la nueva se compara también con los de finca de la inactivada', async () => {
    const nueva = await sustituir({ localidadId: 'norte', precio: '12' });

    await expect(poner(nueva, { precio: '8' })).rejects.toThrow('motivo');
  });
});

describe('el precio de una finca frente a los generales que taparía', () => {
  const DIEZ_DIAS_ANTES = '2026-12-13';
  const AYER = '2026-12-22';
  const ENERO = '2027-01-01';
  const enSur = (precio: string, cambios: Partial<SolicitudDePrecio> = {}) => ({
    localidadId: 'sur',
    precio,
    ...cambios,
  });

  async function conGenerales(desdeElSegundo: string): Promise<string> {
    const id = await crearForma();
    await poner(id, { precio: '10', vigenteDesde: DIEZ_DIAS_ANTES });
    await poner(id, { precio: '15', vigenteDesde: desdeElSegundo });
    return id;
  }

  it('puesto hacia atrás, se compara también con el general que rige hoy', async () => {
    const id = await conGenerales(HOY);

    await expect(poner(id, enSur('12', { vigenteDesde: AYER }))).rejects.toThrow('hoy');
    expect(mundo.precios.filas).toHaveLength(2);
  });

  it('con un alza general ya cargada pide motivo y la constancia guarda ese precio', async () => {
    const id = await conGenerales(ENERO);
    await expect(poner(id, enSur('12'))).rejects.toThrow('motivo');

    await poner(id, enSur('12', { motivo: 'acuerdo con la cuadrilla' }));

    expect(mundo.auditoria.entradas.at(-1)?.anterior).toMatchObject({ precioAnterior: '15', precioNuevo: '12' });
  });

  it('un general que empieza cuando la finca ya tiene otro propio no cuenta', async () => {
    const id = await conGenerales(ENERO);
    await poner(id, enSur('20', { vigenteDesde: ENERO }));

    await expect(poner(id, enSur('12'))).resolves.toBeDefined();
  });

  it('a la finca con precio propio que ya rige no le tocan los generales', async () => {
    const id = await crearForma();
    await poner(id, enSur('11', { vigenteDesde: DIEZ_DIAS_ANTES }));
    await poner(id, { precio: '15', vigenteDesde: ENERO });

    await expect(poner(id, enSur('12'))).resolves.toBeDefined();
  });

  it('también con la forma que sustituye a otra y aún no tiene precio que rija', async () => {
    const nueva = await sustituir({ precio: '10' });
    await poner(nueva, { precio: '15', vigenteDesde: ENERO });

    await expect(poner(nueva, enSur('12'))).rejects.toThrow('motivo');
  });
});

describe('anular el precio de una finca', () => {
  it('quien no la tiene asignada no lo encuentra, y sigue vigente', async () => {
    const { precio } = await poner(await crearForma(), { localidadId: 'sur' });
    mundo.escenario.localidades = [finca('norte', 'Norte')];
    const anular = new AnularPrecioDeLabor(mundo.dependencias).ejecutar(operador, precio.id, 'mal escrito');

    await expect(anular).rejects.toThrow('El precio');
    expect((await mundo.precios.obtener(precio.id)).estado).toBe('vigente');
  });
});

describe('precios que ya no alcanzan', () => {
  const porDia = () => crearForma({ forma: 'dia', unidad: null, usaJornalDeLaPersona: false });
  const cortos = () => new ListarPreciosQueNoAlcanzan(mundo.dependencias).ejecutar(operador);

  beforeEach(() => {
    mundo.escenario.minimos = { hoy: '119.21', futuro: { desde: '2027-01-01', diario: '126.36' } };
  });

  it('el general sigue saliendo aunque la única finca tenga precio propio más adelante', async () => {
    mundo.escenario.localidades = [finca('norte', 'Norte')];
    const id = await porDia();
    await poner(id, { precio: '100' });
    await poner(id, { localidadId: 'norte', precio: '130', vigenteDesde: '2027-01-15' });

    expect(await cortos()).toMatchObject([{ localidadId: null, precio: '100', desde: HOY }]);
  });

  it('salen el que rige y el que empieza después, cada uno desde su día', async () => {
    const id = await porDia();
    await poner(id, { precio: '100' });
    await poner(id, { precio: '120', vigenteDesde: '2027-01-04' });

    expect(await cortos()).toMatchObject([
      { precio: '100', desde: HOY },
      { precio: '120', minimoDiario: '126.36', desde: '2027-01-04' },
    ]);
  });
});
